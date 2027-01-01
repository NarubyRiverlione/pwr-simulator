/**
 * The bypass valve to the condenser, its automatic controller and its operation by hand (ADR 0013). On PRESSURE the
 * controller is proportional plus integral on the steam pressure; on TEMPERATURE the opening follows from the coolant
 * temperature alone (ADR 0023, temperatureControl.ts). Mode, signal, setpoint, integral, the opening asked for by hand
 * and the opening are state. A switch to manual or to PRESSURE does not move the valve. The steam through the valve is its opening times its
 * rated flow, in proportion to the absolute steam pressure. A cold coolant shuts the valve off; the override then allows
 * a quarter of its capacity. A condenser without cooling water or without a vacuum shuts it off too, which the override
 * does not lift (ADR 0014). Each sets the most it may open, which holds the controller and the opening by hand alike.
 * Behind shut main steam isolation valves the controller holds the opening it has (ADR 0021).
 */
import { createKnobLog } from "./knobLog.ts"
import { createTemperatureControl } from "./temperatureControl.ts"

// bar: the setpoint at the start, and the pressure at which the flow is rated (A)
export const BYPASS_SETPOINT = 76.3
// bar the operator can set the setpoint to (A)
export const BYPASS_SETPOINT_RANGE = [5, BYPASS_SETPOINT] as const
// kg/s fully open at the rated pressure: 40 % of full-load steam flow (A)
export const BYPASS_RATED_FLOW = 760
// Opening per bar of pressure above the setpoint
const GAIN = 0.145
// Seconds of the integral action
const INTEGRAL_TIME = 180
// Seconds the valve takes for its full travel
const TRAVEL_TIME = 5

// °C of the coolant average below which the valve is shut off, and from which it may open again (A)
const BYPASS_SHUT_OFF = 289.4
const OPENS_AGAIN = 290.4
// Most the override allows below the shut-off temperature: the cooldown group, a quarter of the capacity
const OVERRIDE_OPENING = 0.25
// mbar of condenser pressure from which the valve is shut off, and below which it may open again (A)
export const CONDENSER_SHUT_OFF = 169
const VACUUM_BACK = 150 // (A)

// kg/s through the valve at this opening, 0 to 1, and steam pressure in bar
export const bypassFlow = (opening: number, pressure: number) =>
  opening * BYPASS_RATED_FLOW * (pressure / BYPASS_SETPOINT)

export type BypassMode = "automatic" | "manual"

// What automatic works on
export type BypassSignal = "pressure" | "temperature"

// Why the condenser shut-off applies
export type CondenserCause = "cooling water" | "vacuum"

export type Bypass = {
  readonly mode: () => BypassMode
  readonly signal: () => BypassSignal
  // bar
  readonly setpoint: () => number
  // 0 shut to 1 fully open
  readonly opening: () => number
  // The opening asked for by hand, 0 to 1; null in automatic
  readonly demand: () => number | null
  // Takes the steam pressure in bar, from which the controller starts
  readonly setMode: (mode: BypassMode, pressure: number) => void
  readonly setSignal: (signal: BypassSignal, pressure: number) => void
  // Commands answer with a refusal reason, or null when accepted. Held means a knob is still turning: the log then
  // waits for the release and takes the value where it ended
  readonly setSetpoint: (bar: number, held?: boolean) => string | null
  readonly setOpening: (percent: number, held?: boolean) => string | null
  readonly release: () => void
  readonly override: () => boolean
  readonly switchOverride: (on: boolean) => void
  // 0 while shut off, a quarter with the override below the shut-off temperature, else 1
  readonly maxOpening: () => number
  // Takes the coolant average in °C, which decides the low temperature shut-off
  readonly sense: (coolant: number) => void
  // Takes how far the coolant average is above the reference temperature in K, and whether the turbine is tripped
  readonly senseDifference: (difference: number, turbineTripped: boolean) => void
  // Whether the low temperature shut-off leaves the valve free to open, fully or in part
  readonly warmEnough: () => boolean
  // Why the condenser shut-off applies, the cooling water first, or null: it shuts the valve, override or not
  readonly condenserCause: () => CondenserCause | null
  // Takes whether any cooling water pump runs, and the condenser pressure in mbar
  readonly senseCondenser: (cooled: boolean, pressure: number) => void
  // Moves the valve for one step at this steam pressure in bar. Isolated from the steam, the controller holds the
  // opening; the shut-offs still shut it
  readonly step: (pressure: number, dt: number, isolated?: boolean) => void
}

const REFUSED_FOR: Readonly<Record<CondenserCause, string>> = {
  "cooling water": "condenser not cooled",
  vacuum: "no vacuum",
}

const within = (part: number) => Math.min(Math.max(part, 0), 1)

// Not a number is outside every range
const outside = (value: number, [low, high]: readonly [number, number]) => !(value >= low && value <= high)

// No winding up while the valve is at an end and the error pushes further past it
const windsUp = (asked: number, error: number, most: number) =>
  (asked <= 0 && error < 0) || (asked >= most && error > 0)

// Starts in automatic, balanced at its setpoint: the integral holds the opening. On load it starts on the temperature
export function createBypass(
  start: number,
  record: (text: string) => void = () => undefined,
  from: BypassSignal = "pressure",
): Bypass {
  let mode: BypassMode = "automatic"
  let signal = from
  const temperature = createTemperatureControl()
  // The opening the temperature asks for, by the last sense
  let onTemperature = 0
  let setpoint: number = BYPASS_SETPOINT
  let opening = within(start)
  let integral = opening
  // The opening asked for by hand, used in manual
  let demand = opening
  let override = false
  // Below the shut-off temperature, and shut off since it was, until it is warm enough to open again
  let cold = false
  let shut = false
  let noCooling = false
  let noVacuum = false
  let most = 1
  const log = createKnobLog(record)

  const setpointNow = () => setpoint
  const demandNow = () => demand

  const condenserCause = (): CondenserCause | null => {
    if (noCooling) return "cooling water"
    return noVacuum ? "vacuum" : null
  }

  const allowed = () => {
    if (condenserCause() !== null) return 0
    if (override) return cold ? OVERRIDE_OPENING : 1
    return shut ? 0 : 1
  }

  // A limit that comes on takes with it what was asked beyond it, so that nothing springs back once it has gone
  const limit = () => {
    const next = allowed()
    demand = Math.min(demand, next)
    // Shut off, the controller starts afresh: from its setpoint, as after a heat-up
    if (next === 0) integral = 0
    else if (next < most) integral = Math.min(integral, next)
    most = next
  }

  // What the controller asks for, and its integral for the next step
  const control = (pressure: number, dt: number) => {
    const error = pressure - setpoint
    const asked = GAIN * error + integral
    if (windsUp(asked, error, most)) {
      // What a switch to automatic left outside 0 to 1 is over once the valve is at an end
      if (integral !== within(integral)) integral = asked <= 0 ? 0 : most
    } else {
      // A switch to automatic can leave the integral outside 0 to 1: from there it only comes back
      const next = integral + (GAIN * error * dt) / INTEGRAL_TIME
      integral = Math.min(Math.max(next, Math.min(integral, 0)), Math.max(integral, 1))
    }
    return Math.min(within(asked), most)
  }

  const automatic = (pressure: number, dt: number, isolated: boolean) => {
    if (isolated) return Math.min(opening, most)
    return signal === "pressure" ? control(pressure, dt) : Math.min(onTemperature, most)
  }

  // The integral that asks for the present opening, so that the valve does not jump
  const takeOver = (pressure: number) => {
    integral = opening - GAIN * (pressure - setpoint)
  }

  return {
    mode: () => mode,
    setpoint: setpointNow,
    opening: () => opening,
    demand: () => (mode === "manual" ? demand : null),
    setMode: (next, pressure) => {
      if (next === mode) return
      log.release()
      mode = next
      if (mode === "manual") demand = Math.min(opening, most)
      else takeOver(pressure)
      record(`Bypass valve ${mode}`)
    },
    signal: () => signal,
    setSignal: (next, pressure) => {
      if (next === signal) return
      log.release()
      signal = next
      if (signal === "pressure") takeOver(pressure)
      record(`Bypass valve on ${signal}`)
    },
    setSetpoint: (bar, held = false) => {
      const [low, high] = BYPASS_SETPOINT_RANGE
      if (outside(bar, BYPASS_SETPOINT_RANGE))
        return `Bypass setpoint refused: not from ${low} to ${high} bar`
      const apply = () => {
        // A new setpoint ends what is left of a switch to automatic: the controller goes on from the opening
        if (bar !== setpoint && integral !== within(integral)) integral = opening
        setpoint = bar
      }
      log.change(setpointNow, () => `Bypass setpoint ${setpoint.toFixed(1)} bar`, apply, held)
      return null
    },
    setOpening: (percent, held = false) => {
      if (mode !== "manual") return "Bypass opening refused: the valve is in automatic"
      if (outside(percent, [0, 100])) return "Bypass opening refused: not from 0 to 100 %"
      const cause = condenserCause()
      if (cause !== null) return `Bypass opening refused: shut off, ${REFUSED_FOR[cause]}`
      if (most === 0) return "Bypass opening refused: shut off, coolant cold"
      const apply = () => {
        demand = Math.min(percent / 100, most)
      }
      log.change(demandNow, () => `Bypass opening set to ${(demand * 100).toFixed(0)} %`, apply, held)
      return null
    },
    release: log.release,
    override: () => override,
    switchOverride: (on) => {
      if (on === override) return
      log.release()
      override = on
      limit()
      record(`Bypass override ${on ? "on" : "off"}`)
    },
    maxOpening: () => most,
    sense: (coolant) => {
      cold = coolant < BYPASS_SHUT_OFF
      shut = cold || (shut && coolant < OPENS_AGAIN)
      limit()
    },
    senseDifference: (difference, turbineTripped) => {
      // A trip lasts only while the valve works on the temperature
      if (mode === "manual" || signal === "pressure") temperature.reset()
      onTemperature = temperature.asked(difference, turbineTripped)
    },
    warmEnough: () => override || !shut,
    condenserCause,
    senseCondenser: (cooled, pressure) => {
      noCooling = !cooled
      noVacuum = pressure >= CONDENSER_SHUT_OFF || (noVacuum && pressure >= VACUUM_BACK)
      limit()
    },
    step: (pressure, dt, isolated = false) => {
      const asked = mode === "automatic" ? automatic(pressure, dt, isolated) : demand
      const travel = dt / TRAVEL_TIME
      opening += Math.min(Math.max(asked - opening, -travel), travel)
    },
  }
}

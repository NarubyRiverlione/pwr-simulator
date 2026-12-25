/**
 * The bypass valve to the condenser, its automatic controller and its operation by hand (ADR 0013). The controller is
 * proportional plus integral on the steam pressure; its mode, setpoint, integral, the opening asked for by hand and the
 * opening are state. A switch of mode does not move the valve. The steam through the valve is its opening times its
 * rated flow, in proportion to the absolute steam pressure.
 */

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

// kg/s through the valve at this opening, 0 to 1, and steam pressure in bar
export const bypassFlow = (opening: number, pressure: number) =>
  opening * BYPASS_RATED_FLOW * (pressure / BYPASS_SETPOINT)

export type BypassMode = "automatic" | "manual"

export type Bypass = {
  readonly mode: () => BypassMode
  // bar
  readonly setpoint: () => number
  // 0 shut to 1 fully open
  readonly opening: () => number
  // The opening asked for by hand, 0 to 1; null in automatic
  readonly demand: () => number | null
  // Takes the steam pressure in bar, from which the controller starts
  readonly setMode: (mode: BypassMode, pressure: number) => void
  // Commands answer with a refusal reason, or null when accepted. Held means a knob is still turning: the log then
  // waits for the release and takes the value where it ended
  readonly setSetpoint: (bar: number, held?: boolean) => string | null
  readonly setOpening: (percent: number, held?: boolean) => string | null
  readonly release: () => void
  // Moves the valve for one step at this steam pressure in bar
  readonly step: (pressure: number, dt: number) => void
}

const within = (part: number) => Math.min(Math.max(part, 0), 1)

// Not a number is outside every range
const outside = (value: number, [low, high]: readonly [number, number]) => !(value >= low && value <= high)

type Turned = { readonly value: () => number; readonly from: number; readonly text: () => string }

// One log entry for a value set at once, and one for a held turn, when it is released
function createLog(record: (text: string) => void) {
  let turned: Turned | null = null
  const release = () => {
    if (turned !== null && turned.value() !== turned.from) record(turned.text())
    turned = null
  }
  return {
    release,
    change: (value: () => number, text: () => string, apply: () => void, held: boolean) => {
      // The turn of another value ends here
      if (!held || turned?.value !== value) release()
      turned ??= { value, from: value(), text }
      apply()
      if (!held) release()
    },
  }
}

// Starts in automatic, balanced at its setpoint: the integral holds the opening
export function createBypass(start: number, record: (text: string) => void = () => undefined): Bypass {
  let mode: BypassMode = "automatic"
  let setpoint: number = BYPASS_SETPOINT
  let opening = within(start)
  let integral = opening
  // The opening asked for by hand, used in manual
  let demand = opening
  const log = createLog(record)

  const setpointNow = () => setpoint
  const demandNow = () => demand

  // What the controller asks for, and its integral for the next step
  const control = (pressure: number, dt: number) => {
    const error = pressure - setpoint
    const asked = GAIN * error + integral
    // No winding up while the valve is at an end and the error pushes further past it
    const pushing = (asked <= 0 && error < 0) || (asked >= 1 && error > 0)
    if (pushing) {
      // What a switch to automatic left outside 0 to 1 is over once the valve is at an end
      if (integral !== within(integral)) integral = asked <= 0 ? 0 : 1
    } else {
      // A switch to automatic can leave the integral outside 0 to 1: from there it only comes back
      const next = integral + (GAIN * error * dt) / INTEGRAL_TIME
      integral = Math.min(Math.max(next, Math.min(integral, 0)), Math.max(integral, 1))
    }
    return within(asked)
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
      if (mode === "manual") demand = opening
      // The integral that asks for the present opening, so that the valve does not jump
      else integral = opening - GAIN * (pressure - setpoint)
      record(`Bypass valve ${mode}`)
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
      const apply = () => {
        demand = percent / 100
      }
      log.change(demandNow, () => `Bypass opening set to ${(demand * 100).toFixed(0)} %`, apply, held)
      return null
    },
    release: log.release,
    step: (pressure, dt) => {
      const asked = mode === "automatic" ? control(pressure, dt) : demand
      const travel = dt / TRAVEL_TIME
      opening += Math.min(Math.max(asked - opening, -travel), travel)
    },
  }
}

/**
 * The generator breaker, its synchronising and the load control (ADR 0022). ARM at a little over 3000 rpm waits for the
 * check relay, which connects the turbine to the grid at the next 12 o'clock of the synchroscope, or cancels with the
 * reason. The grid then holds the rotor at 3000 rpm; OPEN gives it back to the speed control, and a turbine trip opens
 * the breaker at once. The synchroscope turns once a minute for each rpm between rotor and grid. On
 * the grid the turbine load, the steam flow of the turbine in percent of its flow at full load, goes to the minimum at
 * once and from there to the setpoint at the chosen rate. The speed control works the one turbine valve for it. The
 * electrical output is what the shaft has left after the losses of the rotor, less the losses of the generator.
 */
import { approach } from "./approach.ts"
import { FULL_LOAD_TURBINE_STEAM } from "./feedwater.ts"
import { createKnobLog } from "./knobLog.ts"
import { RATED_SPEED, rotorLossesAt } from "./rotor.ts"

const EFFICIENCY = 0.988 // (A)
// rpm at which the check relay closes the breaker
const CLOSE_FROM = 3001 // (A)
const CLOSE_TO = 3003 // (A)
// rpm by which the speed may stand off an edge of that band: the speed offset of a session, and what the control is off
const SPEED_MARGIN = 0.45 // (A)
// rpm of slip up to which the synchroscope follows; further off it rests, as it could not be read
const SCOPE_RANGE = 10 // (A)
// Turns of the synchroscope, 0 at 12 o'clock: it rests and starts at 6 o'clock
const SCOPE_REST = 0.5 // (A)
// Percent turbine load that the breaker picks up at once
const MINIMUM_LOAD = 5 // (A)
// Percent: full load, the highest setpoint (ADR 0023)
const MOST_LOAD = 100
export const LOAD_SETPOINT_RANGE = [MINIMUM_LOAD, MOST_LOAD] as const
// Percent turbine load each minute, up and down
export const LOAD_RATES = [1, 3, 5] as const // (A)
export type LoadRate = (typeof LOAD_RATES)[number]
// Percent turbine load above which OPEN by hand is refused
const OPEN_UP_TO = 10 // (A)
// So that rounding in the valve does not refuse OPEN at that load itself
const ROUNDING = 1e-6

export const turbineLoadOf = (steamFlow: number) => (steamFlow / FULL_LOAD_TURBINE_STEAM) * 100

// Why ARM is refused or, while it waits, cancelled; or null
function closeRefusal(tripped: boolean, speed: number): string | null {
  if (tripped) return "turbine tripped"
  if (speed >= CLOSE_FROM - SPEED_MARGIN && speed <= CLOSE_TO + SPEED_MARGIN) return null
  return `turbine not at ${CLOSE_FROM} to ${CLOSE_TO} rpm`
}

// What the generator needs of the turbine and its rotor
export type GeneratorTurbine = {
  readonly tripped: () => boolean
  // kg/s through the turbine
  readonly steamFlow: () => number
  // The speed control gives up its speed, and takes it again at 3000 rpm
  readonly release: () => void
  readonly takeOver: () => void
}

export type GeneratorRotor = {
  readonly speed: () => number
  readonly lock: () => void
  readonly unlock: () => void
  // MJ the rotor has given to the grid
  readonly toGrid: () => number
}

export type GeneratorReadout = {
  readonly breakerClosed: boolean
  // ARM is accepted and waits for 12 o'clock
  readonly closeWaiting: boolean
  // The last refusal or cancel of the synchronising, until the next command of it is accepted
  readonly synchronisingRefusal: string | null
  // Turns of the synchroscope from 12 o'clock, clockwise while the turbine is fast
  readonly synchroscopePhase: number
  // rpm of the rotor above the grid
  readonly slip: number
  // Percent of the steam flow at full load
  readonly turbineLoad: number
  // Percent
  readonly loadSetpoint: number
  // Percent each minute
  readonly loadRate: LoadRate
  // MWe at the last step
  readonly electricalOutput: number
  // MJ since the preset was loaded: given to the grid, and lost in the generator
  readonly generatorEnergy: { readonly electrical: number; readonly losses: number }
}

export function createGenerator(
  turbine: GeneratorTurbine,
  rotor: GeneratorRotor,
  record: (text: string) => void = () => undefined,
  // Percent turbine load it starts with on the grid; 0 with the breaker open
  onLoad = 0,
) {
  let closed = onLoad > 0
  let waiting = false
  let refusal: string | null = null
  // A cancel that the next step still has to report
  let cancelled: string | null = null
  let phase = closed ? 0 : SCOPE_REST
  // Percent the load control asks for, on its way to the setpoint
  let demand = onLoad
  let setpoint: number = closed ? onLoad : MINIMUM_LOAD
  let rate: LoadRate = LOAD_RATES[0]
  const log = createKnobLog(record)

  const load = () => turbineLoadOf(turbine.steamFlow())
  const setpointNow = () => setpoint

  // Ends the waiting for 12 o'clock with this reason
  const cancel = (reason: string) => {
    waiting = false
    refusal = `Breaker close cancelled: ${reason}`
    cancelled = refusal
    record(refusal)
  }

  // Takes a command of the synchronising: its refusal is kept, an accepted one clears the last
  const noted = (reason: string | null) => {
    refusal = reason
    cancelled = null
    return reason
  }

  // The relay, at 12 o'clock
  const connect = () => {
    waiting = false
    closed = true
    phase = 0
    demand = MINIMUM_LOAD
    rotor.lock()
    turbine.release()
    record("Generator breaker closed")
  }

  // However the breaker opens
  const disconnect = () => {
    log.release()
    refusal = null
    closed = false
    setpoint = MINIMUM_LOAD
    rate = LOAD_RATES[0]
    rotor.unlock()
  }

  // Turns the synchroscope with the slip; an armed breaker closes where it passes 12 o'clock
  const turn = (dt: number) => {
    const slip = rotor.speed() - RATED_SPEED
    if (Math.abs(slip) > SCOPE_RANGE) {
      phase = SCOPE_REST
      return
    }
    const turned = phase + (slip * dt) / 60
    phase = turned - Math.floor(turned)
    if (waiting && turned >= 1) connect()
  }

  return {
    closed: (): boolean => closed,
    turbineLoad: load,
    noted,
    // Answers with a refusal reason, or null when accepted: the breaker then closes at the next 12 o'clock
    close: (): string | null => {
      if (closed || waiting) return null
      const reason = closeRefusal(turbine.tripped(), rotor.speed())
      if (reason !== null) return noted(`Breaker close refused: ${reason}`)
      waiting = true
      record("Generator breaker waiting for 12 o'clock")
      return noted(null)
    },
    // Cancels or closes a waiting ARM, and answers with the reason of a cancel since the last step
    synchronise: (dt: number): string | null => {
      const reason = waiting ? closeRefusal(turbine.tripped(), rotor.speed()) : null
      if (reason !== null) cancel(reason)
      if (!closed) turn(dt)
      const news = cancelled
      cancelled = null
      return news
    },
    open: (): string | null => {
      if (!closed) {
        if (waiting) {
          waiting = false
          record("Generator breaker close cancelled by OPEN")
        }
        return noted(null)
      }
      if (load() > OPEN_UP_TO + ROUNDING) return noted("Breaker open refused: unload first")
      disconnect()
      turbine.takeOver()
      record("Generator breaker opened")
      return null
    },
    // At the moment of a turbine trip
    trip: (): void => {
      if (waiting) cancel("turbine tripped")
      if (!closed) return
      disconnect()
      record("Generator breaker opened by the turbine trip")
    },
    setSetpoint: (percent: number, held = false): string | null => {
      const [low, high] = LOAD_SETPOINT_RANGE
      if (!(percent >= low && percent <= high)) return `Load setpoint refused: not from ${low} to ${high} %`
      const apply = () => {
        setpoint = Math.round(percent)
      }
      log.change(setpointNow, () => `Turbine load setpoint ${setpoint} %`, apply, held)
      return null
    },
    release: log.release,
    // For scenarios only and never sent by the board (ADR 0023): the load steps down at once, as when the grid takes far
    // less. The setpoint goes with it, so that load control does not undo the step
    scenarioLoadDrop: (percent: number): string | null => {
      if (!closed) return "Load drop refused: breaker open"
      if (!(percent >= MINIMUM_LOAD && percent < load()))
        return `Load drop refused: not from ${MINIMUM_LOAD} % to below the load`
      log.release()
      setpoint = Math.round(percent)
      demand = setpoint
      record(`Turbine load dropped to ${setpoint} % by a scenario`)
      return null
    },
    // The setpoint becomes the load there is; with the breaker open there is none to hold
    hold: (): void => {
      if (!closed) return
      log.release()
      const now = load()
      setpoint = Math.min(Math.max(Math.round(now), MINIMUM_LOAD), MOST_LOAD)
      // With too little steam the demand has run ahead of the load: it comes back to where the load is
      demand = Math.min(demand, Math.max(now, setpoint))
      record(`Turbine load held at ${setpoint} %`)
    },
    setRate: (next: LoadRate): string | null => {
      if (!LOAD_RATES.includes(next)) return `No load rate ${next} %/min`
      if (next === rate) return null
      rate = next
      record(`Turbine load rate ${rate} %/min`)
      return null
    },
    // Moves the demand, and answers with the kg/s the load control asks for; null with the breaker open
    step: (dt: number): number | null => {
      if (!closed) return null
      demand = approach(demand, setpoint, (rate / 60) * dt)
      return (demand / 100) * FULL_LOAD_TURBINE_STEAM
    },
    // Takes the MW on the shaft
    readout: (shaft: number): GeneratorReadout => ({
      breakerClosed: closed,
      closeWaiting: waiting,
      synchronisingRefusal: refusal,
      synchroscopePhase: phase,
      slip: rotor.speed() - RATED_SPEED,
      turbineLoad: load(),
      loadSetpoint: setpoint,
      loadRate: rate,
      electricalOutput: closed ? (shaft - rotorLossesAt(RATED_SPEED)) * EFFICIENCY : 0,
      generatorEnergy: {
        electrical: rotor.toGrid() * EFFICIENCY,
        losses: rotor.toGrid() * (1 - EFFICIENCY),
      },
    }),
  }
}

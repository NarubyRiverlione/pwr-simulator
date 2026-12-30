/**
 * The generator breaker and the load control (ADR 0022). CLOSE connects the turbine at about 3000 rpm to the grid, which
 * then holds the rotor there; OPEN gives it back to the speed control, and a turbine trip opens the breaker at once. On
 * the grid the turbine load, the steam flow of the turbine in percent of its flow at full load, goes to the minimum at
 * once and from there to the setpoint at the chosen rate. The speed control works the one turbine valve for it. The
 * electrical output is what the shaft has left after the losses of the rotor, less the losses of the generator.
 */
import { approach } from "./approach.ts"
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { createKnobLog } from "./knobLog.ts"
import { RATED_SPEED, rotorLossesAt } from "./rotor.ts"

const EFFICIENCY = 0.988 // (A)
// rpm off 3000 rpm within which CLOSE is accepted
const CLOSE_WITHIN = 5 // (A)
// Percent turbine load that the breaker picks up at once
const MINIMUM_LOAD = 5 // (A)
// The highest setpoint: a choice of the owner (ADR 0022), which M3.4 takes away
const MOST_LOAD = 60 // (A)
export const LOAD_SETPOINT_RANGE = [MINIMUM_LOAD, MOST_LOAD] as const
// Percent turbine load each minute, up and down
export const LOAD_RATES = [1, 3, 5] as const // (A)
export type LoadRate = (typeof LOAD_RATES)[number]
// Percent turbine load above which OPEN by hand is refused
const OPEN_UP_TO = 10 // (A)
// So that rounding in the valve does not refuse OPEN at that load itself
const ROUNDING = 1e-6

export const turbineLoadOf = (steamFlow: number) => (steamFlow / FULL_LOAD_STEAM) * 100

// Why CLOSE is refused, or null
function closeRefusal(tripped: boolean, speed: number): string | null {
  if (tripped) return "Breaker close refused: turbine tripped"
  if (Math.abs(speed - RATED_SPEED) <= CLOSE_WITHIN) return null
  return `Breaker close refused: turbine not at ${RATED_SPEED} rpm`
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
) {
  let closed = false
  // Percent the load control asks for, on its way to the setpoint
  let demand = 0
  let setpoint: number = MINIMUM_LOAD
  let rate: LoadRate = LOAD_RATES[0]
  const log = createKnobLog(record)

  const load = () => turbineLoadOf(turbine.steamFlow())
  const setpointNow = () => setpoint

  // However the breaker opens
  const disconnect = () => {
    log.release()
    closed = false
    setpoint = MINIMUM_LOAD
    rate = LOAD_RATES[0]
    rotor.unlock()
  }

  return {
    closed: (): boolean => closed,
    // Answers with a refusal reason, or null when accepted
    close: (): string | null => {
      if (closed) return null
      const reason = closeRefusal(turbine.tripped(), rotor.speed())
      if (reason !== null) return reason
      closed = true
      demand = MINIMUM_LOAD
      rotor.lock()
      turbine.release()
      record("Generator breaker closed")
      return null
    },
    open: (): string | null => {
      if (!closed) return null
      if (load() > OPEN_UP_TO + ROUNDING) return "Breaker open refused: unload first"
      disconnect()
      turbine.takeOver()
      record("Generator breaker opened")
      return null
    },
    // At the moment of a turbine trip
    trip: (): void => {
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
      return (demand / 100) * FULL_LOAD_STEAM
    },
    // Takes the MW on the shaft
    readout: (shaft: number): GeneratorReadout => ({
      breakerClosed: closed,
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

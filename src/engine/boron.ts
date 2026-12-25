/**
 * The boron in the coolant: borating and diluting, and the mixing delay (ADR 0010). Two values are kept: the mixed
 * concentration an injection moves, and the concentration that follows it with a first-order lag, which the core and
 * the board read. Both are concentrations, not a mass of boron, so that a heat-up does not change them.
 * Source: docs/research/boron.md.
 */
import { LOOP_VOLUME } from "./loop.ts"

export type InjectionKind = "borate" | "dilute"

export type Injection = {
  readonly kind: InjectionKind
  // Litres set and litres gone in so far
  readonly litres: number
  readonly injected: number
}

export type Circulation = {
  readonly pumps: number
  readonly residualHeatRemoval: boolean
}

// What goes in: its concentration in ppm, its rate in L/s and what the log calls it
const SUPPLIES = {
  borate: { ppm: 7000, rate: 1.9, doing: "Borating", of: "boric acid" }, // rate (A)
  dilute: { ppm: 0, rate: 5, doing: "Diluting", of: "water" }, // rate (A)
} as const

// m³/s of one reactor coolant pump
const PUMP_VOLUME_FLOW = 5.6
// Mixing lag in seconds on residual heat removal alone, and with no circulation at all
const RHR_LAG = 600 // (A)
const STILL_LAG = 600 // (A)

export const NO_CIRCULATION = "no reactor coolant pump or residual heat removal running"

export const circulating = ({ pumps, residualHeatRemoval }: Circulation) => pumps > 0 || residualHeatRemoval

// One loop transit with pumps running (A)
export function mixingSeconds({ pumps, residualHeatRemoval }: Circulation): number {
  if (pumps > 0) return LOOP_VOLUME / (pumps * PUMP_VOLUME_FLOW)
  return residualHeatRemoval ? RHR_LAG : STILL_LAG
}

export function createBoron(start: number, record: (text: string) => void) {
  let mixed = start
  let concentration = start
  let injection: Injection | null = null

  const end = (how: string, why = "") => {
    if (injection === null) return
    const { kind, litres, injected } = injection
    record(`${SUPPLIES[kind].doing} ${how} at ${Math.round(injected * 10) / 10} of ${litres} L${why}`)
    injection = null
  }

  // Feed and bleed: what goes in pushes as much coolant out; 1 L is taken as 1 kg
  const inject = (seconds: number, mass: number) => {
    if (injection === null) return
    const { kind, litres, injected } = injection
    const { ppm, rate, doing, of } = SUPPLIES[kind]
    // The last step is cut so that it ends at exactly the set amount; rounding leaves no sliver behind
    const left = litres - injected
    const last = left <= rate * seconds + 1e-9
    const added = last ? left : rate * seconds
    mixed = ppm + (mixed - ppm) * Math.exp(-added / mass)
    injection = { kind, litres, injected: last ? litres : injected + added }
    if (!last) return
    record(`${doing} done: ${litres} L of ${of}`)
    injection = null
  }

  return {
    concentration: () => concentration,
    injection: () => injection,
    // Returns why it is refused, or null
    start: (kind: InjectionKind, litres: number, circulation: Circulation): string | null => {
      if (!Object.keys(SUPPLIES).includes(kind)) return `No injection called ${kind}`
      if (!Number.isFinite(litres) || litres <= 0) return "Injection refused: set an amount above 0 L"
      if (injection !== null) return "Injection refused: one is already running"
      if (!circulating(circulation)) return `Injection refused: ${NO_CIRCULATION}`
      injection = { kind, litres, injected: 0 }
      record(`${SUPPLIES[kind].doing} started: ${litres} L of ${SUPPLIES[kind].of}`)
      return null
    },
    stop: () => end("stopped"),
    // Takes the kg of coolant in the loop. Returns why it had to stop the injection, or null
    step: (seconds: number, mass: number, circulation: Circulation): string | null => {
      const lost = injection !== null && !circulating(circulation)
      if (lost) end("stopped", `: ${NO_CIRCULATION}`)
      else inject(seconds, mass)
      concentration += (mixed - concentration) * -Math.expm1(-seconds / mixingSeconds(circulation))
      return lost ? `Injection stopped: ${NO_CIRCULATION}` : null
    },
  }
}

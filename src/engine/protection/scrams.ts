/**
 * The scrams and their startup blocks (ADR 0007). A later scram is added as an entry in SCRAMS with its setpoint in
 * limits.ts; a later startup block as a `blockAbovePower` on its entry.
 */
import { exceeded } from "./limits.ts"
import type { Arming, LimitId } from "./limits.ts"

// What the protections read from the plant
export type Readings = {
  // Source range count rate in counts/s
  readonly countRate: number
  // Reactor period in seconds, null is infinite
  readonly period: number | null
  // Reactor power from the neutron level, in percent of full power; decay heat is not in it
  readonly power: number
  // Average coolant temperature in °C
  readonly coolantAverage: number
  // Primary pressure in bar
  readonly pressure: number
  // Coolant flow in percent of full flow
  readonly flow: number
  // K the coolant leaving the core is below boiling
  readonly marginToBoiling: number
  // A relief or safety valve is open
  readonly valveOpen: boolean
}

export type ScramId =
  | "source-range"
  | "intermediate-range"
  | "power-range-low"
  | "power-range-high"
  | "short-period"
  | "pressure-low"
  | "pressure-high"
  | "flow-low"
  | "margin-low"

export type Scram = {
  readonly id: ScramId
  readonly name: string
  readonly trips: (readings: Readings, arming: Arming) => boolean
  // With a startup block: it can be blocked above this power in percent, and comes back below it
  readonly blockAbovePower?: number
}

// Percent power above which the source range can be blocked (A)
const SOURCE_RANGE_BLOCK_POWER = 0.0001
// Percent power above which the two other startup scrams can be blocked
const STARTUP_BLOCK_POWER = 10
// Seconds
const SCRAM_PERIOD = 15

// A rising reactor with a period shorter than this many seconds; a falling one has a negative period
export const periodShorterThan = (period: number | null, seconds: number) =>
  period !== null && period > 0 && period < seconds

const past = (limit: LimitId) => (readings: Readings, arming: Arming) => exceeded(limit, readings, arming)

export const SCRAMS: readonly Scram[] = [
  {
    id: "source-range",
    name: "source range high",
    trips: past("sourceRange"),
    blockAbovePower: SOURCE_RANGE_BLOCK_POWER,
  },
  {
    id: "intermediate-range",
    name: "intermediate range high",
    trips: past("intermediateRange"),
    blockAbovePower: STARTUP_BLOCK_POWER,
  },
  {
    id: "power-range-low",
    name: "power range high, low setting",
    trips: past("powerRangeLow"),
    blockAbovePower: STARTUP_BLOCK_POWER,
  },
  { id: "power-range-high", name: "power range high", trips: past("powerRangeHigh") },
  {
    id: "short-period",
    name: "short period",
    trips: ({ period }) => periodShorterThan(period, SCRAM_PERIOD),
  },
  { id: "pressure-low", name: "pressurizer pressure low", trips: past("pressureLowScram") },
  { id: "pressure-high", name: "pressurizer pressure high", trips: past("pressureHighScram") },
  { id: "flow-low", name: "coolant flow low", trips: past("flowLowScram") },
  { id: "margin-low", name: "margin to boiling low", trips: past("marginLowScram") },
]

// The scrams the operator can block during startup
export const STARTUP_BLOCKS: readonly Scram[] = SCRAMS.filter((scram) => scram.blockAbovePower !== undefined)

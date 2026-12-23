/**
 * The scrams and their startup blocks (ADR 0007). A later scram is added as an entry in SCRAMS; a later startup
 * block as a `blockAbovePower` on its entry.
 */

// What the protections read from the plant
export type Readings = {
  // Source range count rate in counts/s
  readonly countRate: number
  // Reactor period in seconds, null is infinite
  readonly period: number | null
  // Reactor power in percent of full power
  readonly power: number
  // Average coolant temperature in °C
  readonly coolantAverage: number
  // A relief or safety valve is open
  readonly valveOpen: boolean
}

export type ScramId =
  "source-range" | "intermediate-range" | "power-range-low" | "power-range-high" | "short-period"

export type Scram = {
  readonly id: ScramId
  readonly name: string
  readonly trips: (readings: Readings) => boolean
  // With a startup block: it can be blocked above this power in percent, and comes back below it
  readonly blockAbovePower?: number
}

// counts/s
const SOURCE_RANGE_HIGH = 1e5
// Percent power above which the source range can be blocked (A)
const SOURCE_RANGE_BLOCK_POWER = 0.0001
// Percent power of the two startup scrams and of the scram that always stands
const STARTUP_HIGH = 25
const POWER_RANGE_HIGH = 109
// Percent power above which the two can be blocked
const STARTUP_BLOCK_POWER = 10
// Seconds
const SCRAM_PERIOD = 15

// A rising reactor with a period shorter than this many seconds; a falling one has a negative period
export const periodShorterThan = (period: number | null, seconds: number) =>
  period !== null && period > 0 && period < seconds

export const SCRAMS: readonly Scram[] = [
  {
    id: "source-range",
    name: "source range high",
    trips: ({ countRate }) => countRate >= SOURCE_RANGE_HIGH,
    blockAbovePower: SOURCE_RANGE_BLOCK_POWER,
  },
  {
    id: "intermediate-range",
    name: "intermediate range high",
    trips: ({ power }) => power >= STARTUP_HIGH,
    blockAbovePower: STARTUP_BLOCK_POWER,
  },
  {
    id: "power-range-low",
    name: "power range high, low setting",
    trips: ({ power }) => power >= STARTUP_HIGH,
    blockAbovePower: STARTUP_BLOCK_POWER,
  },
  {
    id: "power-range-high",
    name: "power range high",
    trips: ({ power }) => power >= POWER_RANGE_HIGH,
  },
  {
    id: "short-period",
    name: "short period",
    trips: ({ period }) => periodShorterThan(period, SCRAM_PERIOD),
  },
]

// The scrams the operator can block during startup
export const STARTUP_BLOCKS: readonly Scram[] = SCRAMS.filter((scram) => scram.blockAbovePower !== undefined)

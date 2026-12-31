/**
 * The scrams and their startup blocks (ADR 0007). A later scram is added as an entry in SCRAMS with its setpoint in
 * limits.ts, or as a function there when it needs more than one reading; a later startup block as a `blockAbovePower` on its entry, which also puts its blue zone on the gauge.
 */
import type { BypassMode, BypassSignal } from "../bypass.ts"
import { countRateAt } from "../core/core.ts"
import { exceeded, feedwaterBelowSteam, LIMITS } from "./limits.ts"
import type { Arming, Limit, LimitId } from "./limits.ts"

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
  // K the hot leg is above the cold leg
  readonly deltaT: number
  // K the coolant leaving the core is below boiling
  readonly marginToBoiling: number
  // A pressurizer relief or safety valve is open
  readonly pressurizerValveOpen: boolean
  // Percent of the narrow range
  readonly steamGeneratorLevel: number
  readonly deaeratorLevel: number
  // kg/s: all the steam that leaves the steam generators, and the feedwater through the feedwater valve
  readonly steamFlow: number
  readonly mainFeedwaterFlow: number
  // The cause while the warning of the pump trips stands, otherwise null
  readonly feedPumpsTripped: string | null
  // Percent of the hotwell, and m³ in the storage tank
  readonly hotwellLevel: number
  readonly tankContent: number
  // Percent of water in the exhaust of the low pressure turbine, null without turbine steam
  readonly exhaustMoisture: number | null
  readonly steamReliefValveOpen: boolean
  readonly steamSafetyValveOpen: boolean
  // Percent of full power: the heat to the steam generators, and the most the bypass can take of it now
  readonly steamGeneratorHeat: number
  readonly turbineHeat: number
  readonly bypassLimit: number
  // Whether the generator is on the grid, the turbine load in percent and the °C that belong to it
  readonly breakerClosed: boolean
  readonly referenceTemperature: number
  // Whether it is in automatic, and what that works on
  readonly bypassMode: BypassMode
  readonly bypassSignal: BypassSignal
  // Percent open, and the most the valve may open now
  readonly bypassOpening: number
  readonly bypassMaxOpening: number
  // bar
  readonly steamPressure: number
  readonly bypassSetpoint: number
  // pcm the core would be subcritical cold, with all rods in and without xenon, at the present boron
  readonly coldShutdownMargin: number
  // All rods are fully in
  readonly rodsIn: boolean
  readonly residualHeatRemoval: boolean
  readonly allPumpsRunning: boolean
  // mbar
  readonly condenserPressure: number
  // Whether the low temperature shut-off leaves the bypass free to open
  readonly bypassWarmEnough: boolean
  // bar on the bearings of the turbine, and rpm of its rotor
  readonly lubeOilPressure: number
  readonly rotorSpeed: number
  // A protection stopped the turning gear and it has not been switched on since
  readonly turningGearTripped: boolean
  // The gland steam shut by itself, or is open with too little steam
  readonly glandSealLost: boolean
  // The first cause while a protection has the turbine tripped, otherwise null
  readonly turbineTrip: string | null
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
  | "overpower-delta-t"
  | "level-low"
  | "feed-low"

export type Scram = {
  readonly id: ScramId
  readonly name: string
  // Its setpoint in limits.ts, where a gauge can show it
  readonly limit?: LimitId
  readonly trips: (readings: Readings, arming: Arming) => boolean
  // With a startup block: it can be blocked above this power in percent, and comes back below it
  readonly blockAbovePower?: number
}

// Percent power above which the source range can be blocked (A)
const SOURCE_RANGE_BLOCK_POWER = 0.0001
// Percent power above which the two other startup scrams can be blocked
const STARTUP_BLOCK_POWER = 10
const on = (limit: LimitId) => ({
  limit,
  trips: (readings: Readings, arming: Arming) => exceeded(limit, readings, arming),
})

// The first cause of the scram on feedwater below steam flow, which has a lamp of its own on the board
export const FEEDWATER_LOW_SCRAM = "feedwater below steam flow"

export const SCRAMS: readonly Scram[] = [
  {
    id: "source-range",
    name: "source range high",
    ...on("sourceRange"),
    blockAbovePower: SOURCE_RANGE_BLOCK_POWER,
  },
  {
    id: "intermediate-range",
    name: "intermediate range high",
    ...on("intermediateRange"),
    blockAbovePower: STARTUP_BLOCK_POWER,
  },
  {
    id: "power-range-low",
    name: "power range high, low setting",
    ...on("powerRangeLow"),
    blockAbovePower: STARTUP_BLOCK_POWER,
  },
  { id: "power-range-high", name: "power range high", ...on("powerRangeHigh") },
  { id: "short-period", name: "short period", ...on("periodScram") },
  { id: "pressure-low", name: "pressurizer pressure low", ...on("pressureLowScram") },
  { id: "pressure-high", name: "pressurizer pressure high", ...on("pressureHighScram") },
  { id: "flow-low", name: "coolant flow low", ...on("flowLowScram") },
  { id: "margin-low", name: "margin to boiling low", ...on("marginLowScram") },
  { id: "overpower-delta-t", name: "overpower delta T", ...on("deltaTScram") },
  { id: "level-low", name: "steam generator level low", ...on("levelLowScram") },
  // Only the main feedwater counts, as its flow instruments do not see what the start-up feed pump adds
  {
    id: "feed-low",
    name: FEEDWATER_LOW_SCRAM,
    trips: ({ steamFlow, mainFeedwaterFlow, steamGeneratorLevel }) =>
      feedwaterBelowSteam(steamFlow, mainFeedwaterFlow, steamGeneratorLevel),
  },
]

// The scram on a turbine trip: it acts on the event, so it is not in SCRAMS. Percent reactor power (A)
export const TURBINE_TRIP_SCRAM = { name: "turbine trip", abovePower: 50 } as const

// The scrams the operator can block during startup
export const STARTUP_BLOCKS: readonly Scram[] = SCRAMS.filter((scram) => scram.blockAbovePower !== undefined)

// Where the unblocked startup scrams can be blocked, on the gauge of each, for the blue zones
export function blockZones(blocked: ReadonlySet<ScramId>): Limit[] {
  return STARTUP_BLOCKS.filter(({ id }) => !blocked.has(id)).map(({ limit, blockAbovePower }) => {
    // A scram with a block point has a gauge
    const { gauge } = LIMITS[limit as LimitId]
    const power = blockAbovePower as number
    return { gauge, level: "block", side: "above", at: gauge === "countRate" ? countRateAt(power) : power }
  })
}

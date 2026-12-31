/**
 * The setpoints of the protections that a gauge can show, each written once (ADR 0007). The alarms, the scrams and the
 * coloured bands on the gauges all read this table, so a band cannot differ from what it warns of. The blue zone
 * where a startup scram can be blocked is not in it: it comes from the block point on the scram, in scrams.ts.
 * An alarm on a measured value also has a clearing point, a little back past its setpoint; only the alarm reads it.
 * The warning on the lube oil pressure is not either: it is watched only while the rotor turns. Nor is that on the gland
 * seals, which no gauge shows.
 * The two alarms of the bypass, the count rate alarm and that on the coolant off its programme compare a value with
 * another one, so they are not in the
 * table either, and no gauge shows the cold shutdown margin. The warnings of the condenser pressure, the steam generator level, the hotwell, the storage tank and the deaerator are not: their gauges watch no
 * protection, and that of the condenser pressure shows its bands also while it is not watched. The low level scram of the steam generators is in it.
 * The scram on feedwater below steam flow is not: it needs two readings together, and no gauge shows the difference in flow.
 * The trips of the feed pumps are here too, with where they end, for feedTrips.ts and the red bands on the level gauges.
 */
import { CONDENSER_SHUT_OFF } from "../bypass.ts"
import type { BypassMode, BypassSignal } from "../bypass.ts"
import { TANK_VOLUME } from "../hotwell.ts"
import type { Readings, ScramId } from "./scrams.ts"

export type Gauge =
  | "power"
  | "intermediateRange"
  | "countRate"
  | "coolantAverage"
  | "pressure"
  | "flow"
  | "marginToBoiling"
  | "period"
  | "deltaT"
  | "steamGeneratorLevel"

// The reading a gauge shows: the intermediate range reads the reactor power, on its own scale
export const readingOf = (gauge: Gauge) => (gauge === "intermediateRange" ? "power" : gauge)

// What decides whether a limit is watched now
export type Arming = {
  readonly power: number
  readonly blockedScrams: ReadonlySet<ScramId>
  // Primary pressure has been at working pressure in this session
  readonly atWorkingPressure: boolean
}

export type Limit = {
  readonly gauge: Gauge
  // "block" is where a startup scram can be blocked: nothing comes on or trips there
  readonly level: "alarm" | "scram" | "block"
  readonly side: "below" | "above"
  readonly at: number
}

// A setpoint a value is compared with
type Setpoint = {
  readonly side: Limit["side"]
  readonly at: number
  // The value on the setpoint itself counts too
  readonly inclusive?: boolean
  // Where an alarm that is on ends again; without one it ends at the setpoint
  readonly clearsAt?: number
}

type Watched = Limit &
  Setpoint & {
    readonly level: "alarm" | "scram"
    // Only a value above 0 counts: a falling reactor has a negative period, which is not a short one
    readonly positive?: boolean
    // Watched always when left out
    readonly armed?: (arming: Arming) => boolean
  }

// Percent power above which the low pressure scram and the two flow protections are watched
const AT_POWER = 10
// bar from which the low pressure alarm is watched, a little under the 155 bar setpoint (A)
export const WORKING_PRESSURE = 154

// K, hot leg less cold leg at full power and full flow: what the engine has at the start of the 100 % preset
const FULL_POWER_DELTA_T = 33.8 // (A)

const atPower = ({ power }: Arming) => power > AT_POWER
const unblocked = (id: ScramId) => {
  return ({ blockedScrams }: Arming) => {
    return !blockedScrams.has(id)
  }
}

const scram = (gauge: Gauge, side: Limit["side"], at: number, rest: Partial<Watched> = {}): Watched => ({
  gauge,
  level: "scram",
  side,
  at,
  ...rest,
})
const alarm = (gauge: Gauge, side: Limit["side"], at: number, rest: Partial<Watched> = {}): Watched => ({
  gauge,
  level: "alarm",
  side,
  at,
  ...rest,
})

export const LIMITS = {
  // counts/s
  sourceRange: scram("countRate", "above", 1e5, { inclusive: true, armed: unblocked("source-range") }),
  // Percent of full power
  intermediateRange: scram("intermediateRange", "above", 25, {
    inclusive: true,
    armed: unblocked("intermediate-range"),
  }),
  powerRangeLow: scram("power", "above", 25, { inclusive: true, armed: unblocked("power-range-low") }),
  powerRangeHigh: scram("power", "above", 109, { inclusive: true }),
  powerHigh: alarm("power", "above", 103, { clearsAt: 102 }), // (A)
  // The warnings ahead of the three startup scrams, one alarm; counts/s, and percent of full power for the two others
  sourceRangeNear: alarm("countRate", "above", 5e4, {
    inclusive: true,
    clearsAt: 4.5e4, // (A)
    armed: unblocked("source-range"),
  }), // (A)
  intermediateRangeNear: alarm("intermediateRange", "above", 20, {
    inclusive: true,
    clearsAt: 19, // (A)
    armed: unblocked("intermediate-range"),
  }), // (A)
  powerRangeLowNear: alarm("power", "above", 20, {
    inclusive: true,
    clearsAt: 19, // (A)
    armed: unblocked("power-range-low"),
  }), // (A)
  // bar
  pressureLowScram: scram("pressure", "below", 129.6, { armed: atPower }),
  pressureHighScram: scram("pressure", "above", 165.5),
  pressureLowAlarm: alarm("pressure", "below", 150, {
    clearsAt: 151, // (A)
    armed: (arming) => arming.atWorkingPressure,
  }), // (A)
  pressureHighAlarm: alarm("pressure", "above", 160, { clearsAt: 159 }), // (A)
  // Percent of full flow
  flowLowScram: scram("flow", "below", 90, { armed: atPower }),
  flowLowAlarm: alarm("flow", "below", 95, { clearsAt: 96, armed: atPower }), // (A)
  // K
  marginLowScram: scram("marginToBoiling", "below", 8), // (A)
  marginLowAlarm: alarm("marginToBoiling", "below", 15, { clearsAt: 16 }), // (A)
  // Percent of the narrow range
  levelLowScram: scram("steamGeneratorLevel", "below", 11.5),
  // K: 109 %, 103 % and 102 % of delta T at full power. A real setpoint varies with coolant temperature, this one is fixed
  deltaTScram: scram("deltaT", "above", 1.09 * FULL_POWER_DELTA_T), // (A)
  deltaTAlarm: alarm("deltaT", "above", 1.03 * FULL_POWER_DELTA_T, {
    clearsAt: 1.02 * FULL_POWER_DELTA_T, // (A)
  }), // (A)
  // °C average coolant temperature below which no rods can be withdrawn
  coolantCold: alarm("coolantAverage", "below", 288),
  // Reactor period in seconds; the alarm is also the withdrawal block
  periodShort: alarm("period", "below", 30, { positive: true }),
  periodScram: scram("period", "below", 15, { positive: true }),
} satisfies Record<string, Watched>

export type LimitId = keyof typeof LIMITS

// The limits behind the one warning "Startup scram near"
export const STARTUP_SCRAM_WARNINGS: readonly LimitId[] = [
  "sourceRangeNear",
  "intermediateRangeNear",
  "powerRangeLowNear",
]

// The count rate as a multiple of its lowest with all rods in; no gauge shows it, so it is not in LIMITS
const COUNT_RATE_RISEN: Setpoint = { side: "above", at: 2, inclusive: true, clearsAt: 1.8 } // (A)

// pcm; no gauge shows it, and it is always watched (ADR 0018)
const COLD_MARGIN_LOW: Setpoint = { side: "below", at: 1000, clearsAt: 1100 } // (A)

export const coldShutdownMarginLow = (margin: number, on: boolean) => holds(COLD_MARGIN_LOW, margin, on)

// Whether the value is past the setpoint, watched or not; null, an infinite period, never is
export function beyond(id: LimitId, value: number | null, on = false): boolean {
  const limit: Watched = LIMITS[id]
  if (value === null || (limit.positive && value <= 0)) return false
  return holds(limit, value, on)
}

// Whether a real value is on the far side of the setpoint, or on it where that counts
function past({ side, at, inclusive }: Setpoint, value: number): boolean {
  if (inclusive && value === at) return true
  return side === "above" ? value > at : value < at
}

// The rule of the clearing point: an alarm that is on stays on until the value is back at its clearing point
function holds(setpoint: Setpoint, value: number, on: boolean): boolean {
  const { side, clearsAt } = setpoint
  return on && clearsAt !== undefined ? past({ side, at: clearsAt }, value) : past(setpoint, value)
}

// Whether the count rate has risen enough for its alarm; a lowest of null means that it is not watched
export function countRateRisen(countRate: number, lowest: number | null, on: boolean): boolean {
  return lowest !== null && holds(COUNT_RATE_RISEN, countRate / lowest, on)
}

// mbar in the condenser
const CONDENSER_HIGH: Setpoint = { side: "above", at: 135, clearsAt: 125 } // (A)

// Whether the condenser pressure is high; watched only while the low temperature shut-off leaves the bypass free
export function condenserPressureHigh(pressure: number, watched: boolean, on: boolean): boolean {
  return watched && holds(CONDENSER_HIGH, pressure, on)
}

export type CondenserPressureZone = {
  readonly gauge: "condenserPressure"
  readonly level: "alarm" | "scram"
  readonly side: "above"
  // mbar
  readonly at: number
}

// The zones of the condenser pressure gauge: yellow from the warning, red from the condenser shut-off
export const CONDENSER_PRESSURE_ZONES: readonly CondenserPressureZone[] = [
  { gauge: "condenserPressure", level: "alarm", side: "above", at: CONDENSER_HIGH.at },
  { gauge: "condenserPressure", level: "scram", side: "above", at: CONDENSER_SHUT_OFF },
]

// The scram on feedwater below steam flow: kg/s the steam is above the feedwater, and percent of the narrow range
export const FEEDWATER_LOW_SETPOINTS = { mismatch: 756, level: 25.5 } as const
const FEED_MISMATCH: Setpoint = { side: "above", at: FEEDWATER_LOW_SETPOINTS.mismatch }
const FEED_MISMATCH_LEVEL: Setpoint = { side: "below", at: FEEDWATER_LOW_SETPOINTS.level }

// Both together; either one alone does nothing
export const feedwaterBelowSteam = (steamFlow: number, feedwaterFlow: number, level: number) =>
  past(FEED_MISMATCH, steamFlow - feedwaterFlow) && past(FEED_MISMATCH_LEVEL, level)

// Percent of the narrow range
const STEAM_GENERATOR_LOW: Setpoint = { side: "below", at: 25, clearsAt: 27 } // (A)
const STEAM_GENERATOR_HIGH: Setpoint = { side: "above", at: 60, clearsAt: 58 } // (A)

// The trips of the feed pumps (ADR 0016): on high steam generator level and on low deaerator level, in percent
const LEVEL_HIGH_TRIP: Setpoint = { side: "above", at: 69, clearsAt: 60 } // (A) clears
const DEAERATOR_TRIP: Setpoint = { side: "below", at: 10, clearsAt: 12 } // (A)

export const levelHighTrips = (level: number, on: boolean) => holds(LEVEL_HIGH_TRIP, level, on)
export const deaeratorLowTrips = (level: number, on: boolean) => holds(DEAERATOR_TRIP, level, on)

export const steamGeneratorLevelLow = (level: number, on: boolean) => holds(STEAM_GENERATOR_LOW, level, on)
export const steamGeneratorLevelHigh = (level: number, on: boolean) => holds(STEAM_GENERATOR_HIGH, level, on)

export type SteamGeneratorZone = {
  readonly gauge: "steamGeneratorLevel"
  readonly level: "alarm" | "scram"
  readonly side: Limit["side"]
  // Percent of the narrow range
  readonly at: number
}

// The zones of the steam generator level gauge: yellow from each warning, red from the scram and from the trip on high level
export const STEAM_GENERATOR_ZONES: readonly SteamGeneratorZone[] = [
  { level: "alarm" as const, ...STEAM_GENERATOR_LOW },
  { level: "alarm" as const, ...STEAM_GENERATOR_HIGH },
  LIMITS.levelLowScram,
  { level: "scram" as const, ...LEVEL_HIGH_TRIP },
].map(({ level, side, at }) => ({ gauge: "steamGeneratorLevel", level, side, at }))

// Percent of the hotwell
const HOTWELL_LOW: Setpoint = { side: "below", at: 30, clearsAt: 32 } // (A)
const HOTWELL_HIGH: Setpoint = { side: "above", at: 70, clearsAt: 68 } // (A)
// m³ in the storage tank, set in percent of it: 53 % is what the Westinghouse manual reserves for auxiliary feedwater
const ofTank = (percent: number) => (percent * TANK_VOLUME) / 100
const TANK_LOW: Setpoint = { side: "below", at: ofTank(53), clearsAt: ofTank(55) } // (A)

export const hotwellLevelLow = (level: number, on: boolean) => holds(HOTWELL_LOW, level, on)
export const hotwellLevelHigh = (level: number, on: boolean) => holds(HOTWELL_HIGH, level, on)
// Percent of the deaerator
const DEAERATOR_LOW: Setpoint = { side: "below", at: 30, clearsAt: 32 } // (A)
const DEAERATOR_HIGH: Setpoint = { side: "above", at: 70, clearsAt: 68 } // (A)

export const deaeratorLevelLow = (level: number, on: boolean) => holds(DEAERATOR_LOW, level, on)
export const deaeratorLevelHigh = (level: number, on: boolean) => holds(DEAERATOR_HIGH, level, on)
// Takes m³
export const storageTankLow = (content: number, on: boolean) => holds(TANK_LOW, content, on)

export type CondensateZone = {
  readonly gauge: "hotwellLevel" | "storageTank" | "deaeratorLevel"
  // "scram" is drawn red: here the trip on deaerator level
  readonly level: "alarm" | "scram"
  readonly side: Limit["side"]
  // Percent of the hotwell, or m³ in the tank
  readonly at: number
}

// The zones of the hotwell level, storage tank and deaerator level gauges: yellow from each warning, red from the trip
export const CONDENSATE_ZONES: readonly CondensateZone[] = [
  { gauge: "hotwellLevel", level: "alarm", side: HOTWELL_LOW.side, at: HOTWELL_LOW.at },
  { gauge: "hotwellLevel", level: "alarm", side: HOTWELL_HIGH.side, at: HOTWELL_HIGH.at },
  { gauge: "storageTank", level: "alarm", side: TANK_LOW.side, at: TANK_LOW.at },
  { gauge: "deaeratorLevel", level: "alarm", side: DEAERATOR_LOW.side, at: DEAERATOR_LOW.at },
  { gauge: "deaeratorLevel", level: "alarm", side: DEAERATOR_HIGH.side, at: DEAERATOR_HIGH.at },
  { gauge: "deaeratorLevel", level: "scram", side: DEAERATOR_TRIP.side, at: DEAERATOR_TRIP.at },
]

// bar on the bearings of the turbine
const LUBE_OIL_LOW: Setpoint = { side: "below", at: 0.8, clearsAt: 0.9 } // (A)

// Whether the lube oil pressure is low; watched only while the rotor turns
export function lubeOilPressureLow(pressure: number, rotorSpeed: number, on: boolean): boolean {
  return rotorSpeed > 0 && holds(LUBE_OIL_LOW, pressure, on)
}

// mbar in the condenser below which lost gland seals are warned of
const SEALS_WATCHED: Setpoint = { side: "below", at: 500 } // (A)

// Whether the gland seals are warned of as lost; watched only while there is a vacuum to lose
export const glandSealLost = (lost: boolean, condenserPressure: number) =>
  lost && past(SEALS_WATCHED, condenserPressure)

export type TurbineOilZone = {
  readonly gauge: "lubeOilPressure" | "jackingOilPressure"
  readonly level: "alarm"
  readonly side: Limit["side"]
  // bar
  readonly at: number
}

// bar on the bearings and of the lift oil that the turning gear needs
const GEAR_LUBE_OIL: Setpoint = { side: "below", at: 0.3 } // (A)
const GEAR_JACKING_OIL: Setpoint = { side: "below", at: 60 } // (A)

// bar on the bearings that the jacking oil pump needs
const PUMP_LUBE_OIL: Setpoint = { side: "below", at: 0.3 } // (A)

export const jackingOilLacksLubeOil = (lubeOilPressure: number) => past(PUMP_LUBE_OIL, lubeOilPressure)

// Which oil the turning gear lacks, or null when it has both
export function turningGearOilMissing(oil: {
  readonly lubeOilPressure: number
  readonly jackingOilPressure: number
}): string | null {
  if (past(GEAR_LUBE_OIL, oil.lubeOilPressure)) return "lube oil pressure too low"
  if (past(GEAR_JACKING_OIL, oil.jackingOilPressure)) return "jacking oil pressure too low"
  return null
}

// The yellow zones of the oil pressure gauges: the warning on the lube oil and what the turning gear needs of the lift oil
export const TURBINE_OIL_ZONES: readonly TurbineOilZone[] = [
  { gauge: "lubeOilPressure", level: "alarm", side: LUBE_OIL_LOW.side, at: LUBE_OIL_LOW.at },
  { gauge: "jackingOilPressure", level: "alarm", side: GEAR_JACKING_OIL.side, at: GEAR_JACKING_OIL.at },
]

// Percent of water in the exhaust of the low pressure turbine
const EXHAUST_MOISTURE_HIGH: Setpoint = { side: "above", at: 13, inclusive: true, clearsAt: 12 } // (A)

// Watched only while steam flows through the turbine: without it there is no exhaust, and the moisture is null
export const exhaustMoistureHigh = (moisture: number | null, on: boolean) =>
  moisture !== null && holds(EXHAUST_MOISTURE_HIGH, moisture, on)

export type ExhaustMoistureZone = {
  readonly gauge: "exhaustMoisture"
  readonly level: "alarm"
  readonly side: "above"
  // Percent
  readonly at: number
}

export const EXHAUST_MOISTURE_ZONES: readonly ExhaustMoistureZone[] = [
  { gauge: "exhaustMoisture", level: "alarm", side: "above", at: EXHAUST_MOISTURE_HIGH.at },
]

// K the coolant average is off the reference temperature, either way (ADR 0022)
const COOLANT_OFF: Setpoint = { side: "above", at: 2.8, clearsAt: 2 } // (A)
export const COOLANT_OFF_BAND = COOLANT_OFF.at

export const coolantOffProgramme = (difference: number, on: boolean) =>
  holds(COOLANT_OFF, Math.abs(difference), on)

// Percent opening below which the bypass counts as shut, and from which as open again: it closes slowly
const BYPASS_SHUT: Setpoint = { side: "below", at: 0.5, clearsAt: 1 } // (A)

export const bypassCountsShut = (opening: number, shut: boolean) => holds(BYPASS_SHUT, opening, shut)

// The heat to the steam generators in percent of what the bypass can take now
const BYPASS_NEAR: Setpoint = { side: "above", at: 80, inclusive: true, clearsAt: 78 } // (A)
// The opening in percent, and what rounding may leave a fully open valve short of it
const BYPASS_AT: Setpoint = { side: "above", at: 100 - 1e-6, inclusive: true, clearsAt: 98 } // (A)

// Whether the heat is near what the bypass can take; a limit of 0 means shut off, which is not watched
export function bypassNearLimit(heat: number, limit: number, on: boolean): boolean {
  return limit > 0 && holds(BYPASS_NEAR, (heat / limit) * 100, on)
}

type BypassValve = {
  readonly bypassMode: BypassMode
  readonly bypassSignal: BypassSignal
  // Percent, both
  readonly bypassOpening: number
  readonly bypassMaxOpening: number
  // Percent of full power
  readonly bypassLimit: number
  // bar, both
  readonly steamPressure: number
  readonly bypassSetpoint: number
}

// Whether the valve is fully open and that is not enough: on the pressure when it leaves the pressure above the setpoint,
// and in automatic on the coolant temperature, which has no use for that setpoint, as soon as it is fully open. Watched only with the full range allowed: not
// shut off, and not held by the override to a part of it, where this is how a cooldown goes
export function bypassAtItsLimit(valve: BypassValve, on: boolean): boolean {
  const { bypassOpening, bypassMaxOpening, bypassLimit, steamPressure, bypassSetpoint } = valve
  // A limit of 0 with the full range allowed: the isolation valves are not open
  if (bypassMaxOpening < 100 || bypassLimit <= 0) return false
  const onTemperature = valve.bypassMode === "automatic" && valve.bypassSignal === "temperature"
  if (!onTemperature && steamPressure <= bypassSetpoint) return false
  return holds(BYPASS_AT, (bypassOpening / bypassMaxOpening) * 100, on)
}

// A band on the scale of the heat to the steam generators; its setpoint follows the bypass limit
export type BypassHeatZone = {
  readonly gauge: "bypassHeat"
  readonly level: "alarm"
  readonly side: "above"
  // Percent of full power
  readonly at: number
}

// The yellow zone on that scale, which is red from the bypass limit up; none while shut off
export function bypassHeatZones(limit: number, turbine = 0): BypassHeatZone[] {
  if (limit <= 0) return []
  return [
    { gauge: "bypassHeat", level: "alarm", side: "above", at: turbine + (limit * BYPASS_NEAR.at) / 100 },
  ]
}

const armed = (id: LimitId, arming: Arming) => (LIMITS[id] as Watched).armed?.(arming) ?? true

// Whether a watched limit is exceeded; `on` is for its alarm, which holds back to the clearing point
export function exceeded(id: LimitId, readings: Readings, arming: Arming, on = false): boolean {
  return armed(id, arming) && beyond(id, readings[readingOf(LIMITS[id].gauge)], on)
}

// The limits watched now, for the gauges
export function watchedLimits(arming: Arming): Limit[] {
  return (Object.keys(LIMITS) as LimitId[])
    .filter((id) => armed(id, arming))
    .map((id) => {
      const { gauge, level, side, at } = LIMITS[id]
      return { gauge, level, side, at }
    })
}

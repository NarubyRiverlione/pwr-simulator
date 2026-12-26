/**
 * The setpoints of the protections that a gauge can show, each written once (ADR 0007). The alarms, the scrams and the
 * coloured bands on the gauges all read this table, so a band cannot differ from what it warns of. The yellow zone
 * where a startup scram can be blocked is not in it: it comes from the block point on the scram, in scrams.ts.
 * An alarm on a measured value also has a clearing point, a little back past its setpoint; only the alarm reads it.
 */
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

const atPower = ({ power }: Arming) => power > AT_POWER
const unblocked =
  (id: ScramId) =>
  ({ blockedScrams }: Arming) =>
    !blockedScrams.has(id)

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
  // °C average coolant temperature below which no rods can be withdrawn
  coolantCold: alarm("coolantAverage", "below", 288),
  // Reactor period in seconds; the alarm is also the withdrawal block
  periodShort: alarm("period", "below", 30, { positive: true }),
  periodScram: scram("period", "below", 15, { positive: true }),
} satisfies Record<string, Watched>

export type LimitId = keyof typeof LIMITS

// The count rate as a multiple of its lowest with all rods in; no gauge shows it, so it is not in LIMITS
const COUNT_RATE_RISEN: Setpoint = { side: "above", at: 2, inclusive: true, clearsAt: 1.8 } // (A)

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

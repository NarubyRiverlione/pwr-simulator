/**
 * The protections: the scram latch with its first cause, the startup blocks, the scram reset and the alarms
 * (ADR 0007, 0008). The engine calls update after every step and command, and the rod drive obeys the latch.
 */
import { ALARMS, createAlarms, VALVE_ALARM } from "./alarms.ts"
import type { Alarm, AlarmConditions, AlarmId } from "./alarms.ts"
import {
  beyond,
  bypassAtItsLimit,
  bypassCountsShut,
  bypassNearLimit,
  coldShutdownMarginLow,
  condenserPressureHigh,
  coolantOffProgramme,
  countRateRisen,
  deaeratorLevelHigh,
  deaeratorLevelLow,
  exceeded,
  exhaustMoistureHigh,
  glandSealLost,
  hotwellLevelHigh,
  hotwellLevelLow,
  lubeOilPressureLow,
  steamGeneratorLevelHigh,
  STARTUP_SCRAM_WARNINGS,
  steamGeneratorLevelLow,
  storageTankLow,
  watchedLimits,
  WORKING_PRESSURE,
} from "./limits.ts"
import type { Arming, Limit, LimitId } from "./limits.ts"
import { blockZones, SCRAMS, TURBINE_TRIP_SCRAM } from "./scrams.ts"
import type { Readings, Scram, ScramId } from "./scrams.ts"

export const shortPeriodBlocks = (period: number | null) => beyond("periodShort", period)

export const coldBlocks = (coolantAverage: number) => beyond("coolantCold", coolantAverage)

type Result = { readonly ok: true } | { readonly ok: false; readonly reason: string }

const OK: Result = { ok: true }

const refuse = (reason: string): Result => ({ ok: false, reason })

export type ProtectionSnapshot = {
  // The first cause while scrammed, otherwise null
  readonly scram: string | null
  readonly blockedScrams: readonly ScramId[]
  // The startup blocks that can be set now
  readonly blockableScrams: readonly ScramId[]
  readonly alarms: readonly Alarm[]
  // The setpoints watched now and the block points of the unblocked scrams, for the bands on the gauges
  readonly limits: readonly Limit[]
}

type Recorder = (kind: "action" | "alarm" | "scram", text: string) => void

const available = ({ blockAbovePower }: Scram, { power }: Readings) =>
  blockAbovePower !== undefined && power > blockAbovePower

export function createProtection(
  blockedAtStart: readonly ScramId[],
  record: Recorder,
  allPumpsRunAtStart = false,
) {
  const alarms = createAlarms()
  const blocked = new Set<ScramId>(blockedAtStart)
  let cause: string | null = null

  const trip = (by: string) => {
    cause = by
    record("scram", `SCRAM: ${by}`)
  }

  // The lowest count rate since all rods came to be in, null while any rod is out
  let lowestCountRate: number | null = null
  const followCountRate = ({ rodsIn, countRate }: Readings) => {
    lowestCountRate = rodsIn ? Math.min(lowestCountRate ?? countRate, countRate) : null
  }

  // The order tells a heat-up, where the fourth pump starts with RHR in, from a cooldown, where RHR comes after it
  let allPumpsRan = allPumpsRunAtStart
  let rhrHoldsCold = false
  const followRhr = ({ residualHeatRemoval, allPumpsRunning }: Readings) => {
    rhrHoldsCold = residualHeatRemoval && allPumpsRunning && (rhrHoldsCold || !allPumpsRan)
    allPumpsRan = allPumpsRunning
  }

  // Held, so that a bypass that hovers near shut does not make the warning on the programme come and go
  let bypassShut = false

  // Watched only on the grid with the bypass shut: an open bypass holds the steam pressure, and so the coolant
  const offProgramme = (readings: Readings): boolean => {
    bypassShut = bypassCountsShut(readings.bypassOpening, bypassShut)
    if (!readings.breakerClosed || !bypassShut) return false
    const difference = readings.coolantAverage - readings.referenceTemperature
    return coolantOffProgramme(difference, alarms.standing("off-programme"))
  }

  // Each of the three warnings ahead of a startup scram holds back to its own clearing point, under one alarm
  let near: ReadonlySet<LimitId> = new Set()
  const startupScramNear = (readings: Readings, armed: Arming): boolean => {
    near = new Set(STARTUP_SCRAM_WARNINGS.filter((id) => exceeded(id, readings, armed, near.has(id))))
    return near.size > 0
  }

  let shortPeriod = false
  // Stays true once reached, so that the low pressure alarm is off during a heat-up
  let wasAtWorkingPressure = false

  const arming = ({ power, pressure }: Readings): Arming => ({
    power,
    blockedScrams: blocked,
    atWorkingPressure: wasAtWorkingPressure || pressure >= WORKING_PRESSURE,
  })

  // A startup block comes off by itself when power falls
  const removeLostBlock = (scram: Scram, readings: Readings) => {
    if (blocked.has(scram.id) && !available(scram, readings)) {
      blocked.delete(scram.id)
      record("action", `Scram block removed, power low: ${scram.name}`)
    }
  }

  // Armed, not blocked and past its setpoint
  const stands = (scram: Scram, readings: Readings) =>
    !blocked.has(scram.id) && scram.trips(readings, arming(readings))

  // Only the first cause latches
  const tripIfPast = (scram: Scram, readings: Readings) => {
    if (cause === null && stands(scram, readings)) trip(scram.name)
  }

  const checkScrams = (readings: Readings) => {
    for (const scram of SCRAMS) {
      removeLostBlock(scram, readings)
      tripIfPast(scram, readings)
    }
  }

  // At the moment of a turbine trip, not while the turbine stands tripped, so it is not one of SCRAMS. A scram
  // condition of the reactor that stands at that moment is the first cause
  const turbineTripped = (readings: Readings) => {
    checkScrams(readings)
    if (cause === null && readings.power > TURBINE_TRIP_SCRAM.abovePower) trip(TURBINE_TRIP_SCRAM.name)
  }

  // The block comes and goes while the lever is held against it: one alarm, on until the lever is let go
  const holdShortPeriod = ({ period }: Readings, pullingOut: boolean) => {
    shortPeriod = shortPeriodBlocks(period) || (shortPeriod && pullingOut && cause === null)
  }

  const alarmConditions = (readings: Readings, pullingOut: boolean): AlarmConditions => {
    const armed = arming(readings)
    // An alarm on a measured value that is on holds back to its clearing point
    const measured = (id: AlarmId, limit: LimitId) => exceeded(limit, readings, armed, alarms.standing(id))
    return {
      scram: cause === null ? false : { cause },
      "turbine-trip": readings.turbineTrip === null ? false : { cause: readings.turbineTrip },
      "short-period": shortPeriod,
      "coolant-cold": pullingOut && coldBlocks(readings.coolantAverage),
      "off-programme": offProgramme(readings),
      "margin-low": measured("margin-low", "marginLowAlarm"),
      "pressure-low": measured("pressure-low", "pressureLowAlarm"),
      "pressure-high": measured("pressure-high", "pressureHighAlarm"),
      [VALVE_ALARM]: readings.pressurizerValveOpen,
      "bypass-near-limit": bypassNearLimit(
        readings.steamGeneratorHeat - readings.turbineHeat,
        readings.bypassLimit,
        alarms.standing("bypass-near-limit"),
      ),
      "bypass-at-limit": bypassAtItsLimit(readings, alarms.standing("bypass-at-limit")),
      "steam-relief-open": readings.steamReliefValveOpen,
      "steam-safety-open": readings.steamSafetyValveOpen,
      "steam-generator-low": steamGeneratorLevelLow(
        readings.steamGeneratorLevel,
        alarms.standing("steam-generator-low"),
      ),
      "steam-generator-high": steamGeneratorLevelHigh(
        readings.steamGeneratorLevel,
        alarms.standing("steam-generator-high"),
      ),
      "condenser-pressure-high": condenserPressureHigh(
        readings.condenserPressure,
        readings.bypassWarmEnough,
        alarms.standing("condenser-pressure-high"),
      ),
      "hotwell-low": hotwellLevelLow(readings.hotwellLevel, alarms.standing("hotwell-low")),
      "hotwell-high": hotwellLevelHigh(readings.hotwellLevel, alarms.standing("hotwell-high")),
      "tank-low": storageTankLow(readings.tankContent, alarms.standing("tank-low")),
      "deaerator-low": deaeratorLevelLow(readings.deaeratorLevel, alarms.standing("deaerator-low")),
      "deaerator-high": deaeratorLevelHigh(readings.deaeratorLevel, alarms.standing("deaerator-high")),
      "feed-pumps-tripped": readings.feedPumpsTripped === null ? false : { cause: readings.feedPumpsTripped },
      "flow-low": measured("flow-low", "flowLowAlarm"),
      "delta-t-high": measured("delta-t-high", "deltaTAlarm"),
      "rhr-on": rhrHoldsCold,
      "power-high": measured("power-high", "powerHigh"),
      "startup-scram-near": startupScramNear(readings, armed),
      "count-rate-rising": countRateRisen(
        readings.countRate,
        lowestCountRate,
        alarms.standing("count-rate-rising"),
      ),
      "cold-margin-low": coldShutdownMarginLow(
        readings.coldShutdownMargin,
        alarms.standing("cold-margin-low"),
      ),
      "lube-oil-low": lubeOilPressureLow(
        readings.lubeOilPressure,
        readings.rotorSpeed,
        alarms.standing("lube-oil-low"),
      ),
      "turning-gear-tripped": readings.turningGearTripped,
      "exhaust-moisture-high": exhaustMoistureHigh(
        readings.exhaustMoisture,
        alarms.standing("exhaust-moisture-high"),
      ),
      "gland-seal-lost": glandSealLost(readings.glandSealLost, readings.condenserPressure),
    }
  }

  // The scram has its own entry
  const recordAlarms = (came: readonly Alarm[]) => {
    for (const { id, cause } of came) {
      const name = ALARMS.find((alarm) => alarm.id === id)?.name
      if (id !== "scram") record("alarm", `Alarm: ${name}${cause === undefined ? "" : `: ${cause}`}`)
    }
  }

  // Returns whether there is a new alarm; a scram is one
  const update = (readings: Readings, pullingOut: boolean): boolean => {
    wasAtWorkingPressure = arming(readings).atWorkingPressure
    checkScrams(readings)
    holdShortPeriod(readings, pullingOut)
    followCountRate(readings)
    followRhr(readings)
    const came = alarms.update(alarmConditions(readings, pullingOut))
    recordAlarms(came)
    return came.length > 0
  }

  // A plant that starts tripped: latched and its alarms seen, so no horn and no SCRAM entry in the log
  const startTripped = (id: ScramId, readings: Readings) => {
    cause = (SCRAMS.find((scram) => scram.id === id) as Scram).name
    alarms.update(alarmConditions(readings, false))
    alarms.acknowledge()
    record("action", `Reactor tripped at start: ${cause}`)
  }

  // Puts a startup block on or takes it off
  const setBlock = ({ id, name }: Scram, on: boolean) => {
    if (on) blocked.add(id)
    else blocked.delete(id)
    record("action", `Scram block ${on ? "set" : "removed"}: ${name}`)
  }

  return {
    update,
    startTripped,
    turbineTripped,
    followRhr,
    scrammed: () => cause !== null,
    // The period block as the operator is told of it: steady while the lever is held against it
    shortPeriod: () => shortPeriod,
    manualScram: (): Result => {
      if (cause === null) trip("manual")
      return OK
    },
    reset: (rodsIn: boolean, readings: Readings): Result => {
      if (cause === null) return refuse("Scram reset refused: no scram")
      if (!rodsIn) return refuse("Scram reset refused: rods not all in")
      // Accepting it would scram again at once
      const standing = SCRAMS.find((scram) => stands(scram, readings))
      if (standing !== undefined) return refuse(`Scram reset refused: ${standing.name}`)
      cause = null
      record("action", "Scram reset")
      return OK
    },
    block: (id: ScramId, on: boolean, readings: Readings): Result => {
      const scram = SCRAMS.find((other) => other.id === id)
      if (scram?.blockAbovePower === undefined) return refuse(`No scram block for ${id}`)
      if (blocked.has(id) === on) return OK
      if (on && !available(scram, readings))
        return refuse(`Scram block refused: power not above ${scram.blockAbovePower} %`)
      setBlock(scram, on)
      return OK
    },
    acknowledge: (): Result => {
      if (alarms.acknowledge()) record("action", "Alarms acknowledged")
      return OK
    },
    snapshot: (readings: Readings): ProtectionSnapshot => ({
      scram: cause,
      blockedScrams: [...blocked],
      blockableScrams: SCRAMS.filter((scram) => available(scram, readings)).map(({ id }) => id),
      alarms: alarms.lit(),
      limits: [...watchedLimits(arming(readings)), ...blockZones(blocked)],
    }),
  }
}

/**
 * The protections: the scram latch with its first cause, the startup blocks, the scram reset and the alarms
 * (ADR 0007, 0008). The engine calls update after every step and command, and the rod drive obeys the latch.
 */
import { VALVE_ALARM } from "../alarms.ts"
import { ALARMS, createAlarms } from "./alarms.ts"
import type { Alarm } from "./alarms.ts"
import { periodShorterThan, SCRAMS } from "./scrams.ts"
import type { Readings, Scram, ScramId } from "./scrams.ts"

// A period shorter than this many seconds blocks withdrawal
const BLOCK_PERIOD = 30
// Average coolant temperature in °C below which no rods can be withdrawn
export const COLD_BLOCK_CELSIUS = 288
// The power high alarm comes on above this percent of full power
const POWER_HIGH = 103 // (A)

export const shortPeriodBlocks = (period: number | null) => periodShorterThan(period, BLOCK_PERIOD)

export const coldBlocks = (coolantAverage: number) => coolantAverage < COLD_BLOCK_CELSIUS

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
}

type Recorder = (kind: "action" | "alarm" | "scram", text: string) => void

const available = ({ blockAbovePower }: Scram, { power }: Readings) =>
  blockAbovePower !== undefined && power > blockAbovePower

export function createProtection(blockedAtStart: readonly ScramId[], record: Recorder) {
  const alarms = createAlarms()
  const blocked = new Set<ScramId>(blockedAtStart)
  let cause: string | null = null

  const trip = (by: string) => {
    cause = by
    record("scram", `SCRAM: ${by}`)
  }

  let shortPeriod = false

  // Returns whether there is a new alarm; a scram is one
  const update = (readings: Readings, pullingOut: boolean): boolean => {
    for (const scram of SCRAMS) {
      if (blocked.has(scram.id) && !available(scram, readings)) {
        blocked.delete(scram.id)
        record("action", `Scram block removed, power low: ${scram.name}`)
      }
      if (cause === null && !blocked.has(scram.id) && scram.trips(readings)) trip(scram.name)
    }
    // The block comes and goes while the lever is held against it: one alarm, on until the lever is let go
    shortPeriod = shortPeriodBlocks(readings.period) || (shortPeriod && pullingOut && cause === null)
    const came = alarms.update({
      scram: cause === null ? false : { cause },
      "short-period": shortPeriod,
      "coolant-cold": pullingOut && coldBlocks(readings.coolantAverage),
      [VALVE_ALARM]: readings.valveOpen,
      "power-high": readings.power > POWER_HIGH,
    })
    // The scram has its own entry
    for (const { id } of came)
      if (id !== "scram") record("alarm", `Alarm: ${ALARMS.find((alarm) => alarm.id === id)?.name}`)
    return came.length > 0
  }

  return {
    update,
    scrammed: () => cause !== null,
    // The period block as the operator is told of it: steady while the lever is held against it
    shortPeriod: () => shortPeriod,
    manualScram: (): Result => {
      if (cause === null) trip("manual")
      return OK
    },
    reset: (rodsIn: boolean): Result => {
      if (cause === null) return refuse("Scram reset refused: no scram")
      if (!rodsIn) return refuse("Scram reset refused: rods not all in")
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
      if (on) blocked.add(id)
      else blocked.delete(id)
      record("action", `Scram block ${on ? "set" : "removed"}: ${scram.name}`)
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
    }),
  }
}

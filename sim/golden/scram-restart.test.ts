import { describe, expect, it } from "vitest"
import type { Command, CommandResult, Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"

const STARTUP = ["intermediate-range", "power-range-low"] as const
const SHUTDOWN = ["SA", "SB", "SC", "SD", "SE"] as const

const HOUR = 3600
// The slowest decay heat group takes days to build up: after 48 h at power the hour-after figure is within its band
const SCRAM_AT = 48 * HOUR
// The operator resets as soon as the rods are in, and waits for the decay heat check before pulling again
const RESTART_AFTER = HOUR
const RESTART_AT = SCRAM_AT + RESTART_AFTER
const END_AFTER = RESTART_AFTER + 0.75 * HOUR
// The shorter run that compares the playback speeds: long enough to reach full power and hold it
const SHORT_SCRAM_AT = 3 * HOUR
// Percent power at which the operator holds the restarted reactor critical
const HOLD_POWER = 0.001

type Send = (command: Command) => CommandResult

function lever(snapshot: Snapshot, send: Send, wanted: "in" | "out" | null) {
  if (wanted === null) {
    if (snapshot.lever !== null) send({ type: "releaseRods" })
  } else if (snapshot.lever !== wanted) send({ type: "moveRods", direction: wanted })
}

function select(snapshot: Snapshot, send: Send, selection: string) {
  if (snapshot.rodSelection !== selection) send({ type: "selectRods", selection })
}

const rising = ({ period }: Snapshot) => period !== null && period > 0 && period < 100

// Raises to full power with the startup scrams blocked and holds it there, trimming as the decay heat builds up
function raise(snapshot: Snapshot, send: Send) {
  for (const scram of STARTUP)
    if (snapshot.blockableScrams.includes(scram) && !snapshot.blockedScrams.includes(scram))
      send({ type: "blockScram", scram, on: true })
  select(snapshot, send, "sequence")
  // pcm the operator aims for: three per percent still to go, at most 40
  const target = Math.min(3 * (100 - snapshot.power), 40)
  if (snapshot.reactivity < target - 1 && snapshot.power < 99.5 && !rising(snapshot))
    lever(snapshot, send, "out")
  else if (snapshot.reactivity > target + 5 || snapshot.power > 100.5) lever(snapshot, send, "in")
  else lever(snapshot, send, null)
}

// Shutdown banks first, then the sequence to critical, as in the approach to critical
function restart(snapshot: Snapshot, send: Send) {
  if (snapshot.blockableScrams.includes("source-range") && !snapshot.blockedScrams.includes("source-range"))
    send({ type: "blockScram", scram: "source-range", on: true })
  const bank = SHUTDOWN.find((name) => snapshot.rods[name].some((percent) => percent < 100))
  select(snapshot, send, bank ?? "sequence")
  const target = snapshot.power < HOLD_POWER ? 40 : 0
  const waiting = snapshot.reactivity > -300 && rising(snapshot)
  if (bank !== undefined || (snapshot.reactivity < target - 10 && !waiting)) lever(snapshot, send, "out")
  else if (snapshot.reactivity > target + 10) lever(snapshot, send, "in")
  else lever(snapshot, send, null)
}

// A scripted operator who keeps nothing of its own and goes by the plant time it reads
const operator = (scramAt: number) => (snapshot: Snapshot, send: Send) => {
  const time = Math.round(snapshot.plantTime)
  if (time < scramAt) raise(snapshot, send)
  else if (time === scramAt) send({ type: "scram" })
  else if (snapshot.scram !== null) {
    if (Object.values(snapshot.rods).every((groups) => groups.every((percent) => percent === 0)))
      send({ type: "resetScram" })
  } else if (time >= scramAt + RESTART_AFTER) restart(snapshot, send)
}

describe("golden: scram from full power and restart", () => {
  // Two days of plant time, stepped once
  it("leaves decay heat in the fuel, resets and comes back to critical", { timeout: 600_000 }, () => {
    const { final, samples } = runScenario({
      preset: "critical",
      seconds: SCRAM_AT + END_AFTER,
      operate: operator(SCRAM_AT),
      compareSpeeds: false,
    })
    const at = (seconds: number) => samples[seconds / 60] as Snapshot

    const before = at(SCRAM_AT)
    expect(Math.abs(before.power - 100)).toBeLessThan(1)
    expect(before.decayHeat).toBeGreaterThan(5.5)
    // Decay heat is part of the 3411 MW, not on top of it
    expect(before.heat.core).toBeLessThanOrEqual(34.11 * before.power)
    expect(before.heat.core).toBeGreaterThan(34.11 * 99)
    expect(Math.abs(before.coolantAverage - 309)).toBeLessThanOrEqual(2)
    expect(Math.abs(before.hotLeg - 325)).toBeLessThanOrEqual(4)
    expect(Math.abs(before.coldLeg - 290)).toBeLessThanOrEqual(4)
    expect(Math.abs(before.steamPressure - 70)).toBeLessThanOrEqual(1)
    expect(Math.abs(before.fuel - 850)).toBeLessThanOrEqual(50)

    const shut = at(RESTART_AT)
    expect(Math.abs(shut.decayHeat - 1.3)).toBeLessThanOrEqual(0.3)
    expect(shut.scram).toBeNull()
    expect(shut.power).toBeLessThan(HOLD_POWER)
    // Nothing but decay heat is left, and it is still steaming off with the pump heat
    expect(shut.heat.core / (34.11 * shut.decayHeat)).toBeCloseTo(1, 2)
    expect(shut.heat.steamGenerator).toBeGreaterThan(shut.heat.core)
    expect(shut.heat.steamGenerator).toBeCloseTo(shut.heat.core + shut.heat.pumps, -1)

    // Held on the steam generator: never cold enough to block withdrawal
    for (const sample of samples.slice(SCRAM_AT / 60)) {
      expect(sample.coolantAverage).toBeGreaterThanOrEqual(288)
      expect(sample.residualHeatRemoval).toBe(false)
    }
    expect(final.scram).toBeNull()
    expect(Math.abs(final.reactivity)).toBeLessThanOrEqual(10)
    expect(final.power).toBeGreaterThanOrEqual(HOLD_POWER)
    expect(final.blockedScrams).toEqual(["source-range"])
    const texts = final.log.map((entry) => entry.text)
    expect(texts).toContain("Scram reset")
    // The manual scram is the only one; its cooldown of the coolant sags the pressure, and nothing else alarmed
    expect(final.log.filter((e) => e.kind === "scram").map((e) => e.text)).toEqual(["SCRAM: manual"])
    const alarms = final.log.filter((e) => e.kind === "alarm")
    expect(alarms.map((e) => e.text)).toEqual(["Alarm: Pressurizer pressure low"])
    expect(alarms[0]?.time).toBeGreaterThan(SCRAM_AT)

    // Every half hour of the long run, then every minute from just before the scram
    const kept = samples.filter((_, minute) => minute % 30 === 0 || minute * 60 >= SCRAM_AT - 600)
    const file = new URL("scram-restart.json", import.meta.url)
    const differences = compareRecorded(file, kept, {
      power: { value: (s) => s.power, within: 0.01, relative: true },
      decayHeat: { value: (s) => s.decayHeat, within: 0.01, relative: true },
      reactivity: { value: (s) => s.reactivity, within: 2 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.2 },
      fuel: { value: (s) => s.fuel, within: 2 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.1 },
      pressure: { value: (s) => s.pressure, within: 0.2 },
      bankC: { value: (s) => s.rods.C[0] as number, within: 0.5 },
      bankD: { value: (s) => s.rods.D[0] as number, within: 0.5 },
    })
    expect(differences).toEqual([])
  })

  // The runner itself throws when a playback speed gives another result
  it("runs the same at every playback speed", { timeout: 120_000 }, () => {
    const { final, samples } = runScenario({
      preset: "critical",
      seconds: SHORT_SCRAM_AT + END_AFTER,
      operate: operator(SHORT_SCRAM_AT),
    })
    expect(Math.abs((samples[SHORT_SCRAM_AT / 60] as Snapshot).power - 100)).toBeLessThan(1)
    expect(final.log.filter((e) => e.kind === "scram").map((e) => e.text)).toEqual(["SCRAM: manual"])
    expect(final.log.map((entry) => entry.text)).toContain("Scram reset")
    expect(final.scram).toBeNull()
    expect(final.power).toBeGreaterThanOrEqual(HOLD_POWER)
  })
})

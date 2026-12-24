import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { HOLD_POWER } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { RESTART_AFTER, SCENARIOS, SCRAM_AT, SHORT_SCRAM_AT } from "../scenarios.ts"

const RESTART_AT = SCRAM_AT + RESTART_AFTER

describe("golden: scram from full power and restart", () => {
  // Two days of plant time, stepped once
  it("leaves decay heat in the fuel, resets and comes back to critical", { timeout: 600_000 }, () => {
    const { final, samples } = runScenario(SCENARIOS["scram-restart"])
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

    // With the decay heat built up, and nothing while scrammed although steam still flows
    expect(Math.abs(before.electricalOutput - 1200)).toBeLessThan(10)

    const shut = at(RESTART_AT)
    expect(Math.abs(shut.decayHeat - 1.3)).toBeLessThanOrEqual(0.3)
    expect(shut.scram).toBeNull()
    expect(at(SCRAM_AT + 60).steamFlow).toBeGreaterThan(0)
    expect(at(SCRAM_AT + 60).electricalOutput).toBe(0)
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
    const { final, samples } = runScenario(SCENARIOS["scram-restart-short"])
    expect(Math.abs((samples[SHORT_SCRAM_AT / 60] as Snapshot).power - 100)).toBeLessThan(1)
    expect(final.log.filter((e) => e.kind === "scram").map((e) => e.text)).toEqual(["SCRAM: manual"])
    expect(final.log.map((entry) => entry.text)).toContain("Scram reset")
    expect(final.scram).toBeNull()
    expect(final.power).toBeGreaterThanOrEqual(HOLD_POWER)
  })
})

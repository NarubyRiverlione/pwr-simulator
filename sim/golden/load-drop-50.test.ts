/**
 * A large load drop (ADR 0023): from the preset at 100 % the turbine load steps to 50 % with the bypass on temperature,
 * and no operator does anything. The bypass takes the steam: no scram and no steam relief valve.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { DISTURBED_AT } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("golden: a load drop from 100 to 50 %", () => {
  it("is caught by the bypass, without a scram or a steam relief valve, and settles", () => {
    const seen: Snapshot[] = []
    const { final, samples } = runScenario(SCENARIOS["load-drop-50"], undefined, (s, second) => {
      seen[second] = s
    })
    for (const s of seen) {
      expect(s.scram).toBeNull()
      expect(s.steamReliefValveOpening).toBe(0)
      expect(s.steamSafetyValvesOpen).toBe(0)
    }
    expect(seen[DISTURBED_AT]?.turbineLoad).toBeCloseTo(100, 0)
    expect(seen[DISTURBED_AT + 2]?.turbineLoad).toBeCloseTo(50, 0)
    // Measured: the pressurizer relief valve opens for a moment, as the research expects from a step of about 25 % up
    expect(seen.filter((s) => s.pressurizerReliefValvesOpen).length).toBeLessThan(10)

    expect(final).toMatchObject({ loadSetpoint: 50, bypassOpening: 100, breakerClosed: true })
    expect(final.turbineLoad).toBeCloseTo(50, 1)
    // Measured: the reactor stays at 96 %, on its temperature feedback alone
    expect(Math.abs(final.power - 96)).toBeLessThan(1)
    const before = seen[seen.length - 301] as Snapshot
    expect(Math.abs(final.power - before.power)).toBeLessThan(0.5)
    expect(Math.abs(final.coolantAverage - before.coolantAverage)).toBeLessThan(0.5)

    const file = new URL("load-drop-50.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      turbineLoad: { value: (s) => s.turbineLoad, within: 0.5 },
      electricalOutput: { value: (s) => s.electricalOutput, within: 5 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
      power: { value: (s) => s.power, within: 1 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.5 },
      primaryPressure: { value: (s) => s.pressure, within: 1 },
    })
    expect(differences).toEqual([])
  }, 120_000)
})

/**
 * A turbine trip by hand at 20 % turbine load (ADR 0022): below 50 % reactor power there is no scram. The breaker opens,
 * the reactor runs on and the bypass takes the steam, without a relief valve.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS, TRIP_AT_LOW_LOAD } from "../scenarios.ts"

describe("golden: a turbine trip at 20 % turbine load", () => {
  it("keeps the reactor running and hands the steam to the bypass", () => {
    const seen: Snapshot[] = []
    const { final, samples } = runScenario(SCENARIOS["trip-low-load"], undefined, (s, second) => {
      seen[second] = s
    })
    const before = seen[TRIP_AT_LOW_LOAD] as Snapshot
    const after = seen.slice(TRIP_AT_LOW_LOAD + 1)

    expect(before).toMatchObject({ breakerClosed: true, bypassOpening: 0 })
    expect(before.turbineLoad).toBeCloseTo(20, 1)
    expect(before.power).toBeLessThan(30)

    for (const s of after) {
      expect(s.scram).toBeNull()
      expect(s).toMatchObject({ turbineTripped: true, breakerClosed: false, turbineSteamFlow: 0 })
      expect(s.steamReliefValveOpening).toBe(0)
      expect(s.steamSafetyValvesOpen).toBe(0)
      expect(s.pressurizerReliefValvesOpen).toBe(false)
      expect(Math.abs(s.power - before.power)).toBeLessThan(5)
    }
    expect(final.bypassOpening).toBeGreaterThan(35)
    expect(Math.abs(final.steamPressure - 76.3)).toBeLessThan(0.5)

    const file = new URL("trip-low-load.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      turbineLoad: { value: (s) => s.turbineLoad, within: 0.5 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
      power: { value: (s) => s.power, within: 1 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.5 },
      primaryPressure: { value: (s) => s.pressure, within: 1 },
    })
    expect(differences).toEqual([])
  }, 120_000)
})

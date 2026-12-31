/**
 * A turbine trip by hand at 60 % turbine load (ADR 0022): above 50 % reactor power it scrams. The turbine is tripped, the
 * breaker open, and the bypass soon takes little, as the reactor makes only decay heat.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS, TRIP_AT_HIGH_LOAD } from "../scenarios.ts"

describe("golden: a turbine trip at 60 % turbine load", () => {
  it("scrams the reactor, with the turbine tripped and the breaker open", () => {
    const seen: Snapshot[] = []
    const { final, samples } = runScenario(SCENARIOS["trip-high-load"], undefined, (s, second) => {
      seen[second] = s
    })
    const before = seen[TRIP_AT_HIGH_LOAD] as Snapshot

    expect(before).toMatchObject({ breakerClosed: true, scram: null })
    expect(before.turbineLoad).toBeCloseTo(60, 1)
    expect(before.power).toBeGreaterThan(50)

    expect(seen[TRIP_AT_HIGH_LOAD + 1]).toMatchObject({
      scram: "turbine trip",
      turbineTripped: true,
      turbineTripCause: "by hand",
      breakerClosed: false,
      electricalOutput: 0,
    })
    for (const s of seen.slice(TRIP_AT_HIGH_LOAD + 1)) {
      expect(s.steamSafetyValvesOpen).toBe(0)
      expect(s.steamPressure).toBeLessThan(80)
    }
    expect(final.power).toBeLessThan(5)
    expect(final.bypassOpening).toBeLessThan(10)

    const file = new URL("trip-high-load.json", import.meta.url)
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

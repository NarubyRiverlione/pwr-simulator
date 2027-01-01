/**
 * The reheater switched off at 100 % and on again (ADR 0023): wetter exhaust and less output meanwhile.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { DISTURBED_AT, REHEATER_OFF_FOR } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the reheater off and on again at 100 %", () => {
  it("wets the exhaust and costs output while off, and comes back", () => {
    const seen: Snapshot[] = []
    const { final } = runScenario(SCENARIOS["reheater-off-on"], undefined, (s, second) => {
      seen[second] = s
    })
    const before = seen[DISTURBED_AT] as Snapshot
    const off = seen[DISTURBED_AT + REHEATER_OFF_FOR] as Snapshot

    // Measured: moisture from 10.4 to 15.2 %, as the research's 15 % with the separator only
    expect(before.exhaustMoisture).toBeCloseTo(10.4, 0)
    expect(off.exhaustMoisture).toBeCloseTo(15.2, 0)
    expect(off.alarms.map(({ id }) => id)).toContain("exhaust-moisture-high")
    // Measured: 1216 to 1105 MWe at the same turbine load, as the reactor makes 9 % less. The research's 1210 MWe is
    // for the same heat
    expect(off.turbineLoad).toBeCloseTo(100, 1)
    expect(Math.abs(off.electricalOutput - 1105)).toBeLessThan(10)
    expect(Math.abs(off.power - 90.6)).toBeLessThan(1)

    for (const s of seen) {
      expect(s.scram).toBeNull()
      expect(s.steamReliefValveOpening).toBe(0)
    }
    expect(final.exhaustMoisture).toBeCloseTo(10.4, 0)
    expect(Math.abs(final.electricalOutput - 1212)).toBeLessThan(10)
    // The coolant settles a little below its reference, so the load stays just under 100 %
    expect(final.turbineLoad).toBeGreaterThan(99)
  }, 120_000)
})

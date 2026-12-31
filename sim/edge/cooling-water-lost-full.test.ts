/**
 * All cooling water lost at 100 %: turbine trip, scram, the bypass shut and the steam to the valves.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { DISTURBED_AT } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: all cooling water lost at 100 %", () => {
  it("trips the turbine and scrams, shuts the bypass and leaves the steam to the valves", () => {
    const seen: Snapshot[] = []
    const { final } = runScenario(SCENARIOS["cooling-water-lost-full"], undefined, (s, second) => {
      seen[second] = s
    })
    const lost = seen[DISTURBED_AT + 2] as Snapshot

    expect(lost).toMatchObject({ scram: "turbine trip", turbineTripped: true, breakerClosed: false })
    expect(lost.turbineTripCause).toBe("no cooling water pump")
    for (const s of seen.slice(DISTURBED_AT + 10)) expect(s.bypassOpening).toBe(0)
    // Measured: the relief valve fully open, one safety valve step, 82.6 bar at most
    expect(Math.max(...seen.map((s) => s.steamReliefValveOpening))).toBe(100)
    expect(Math.max(...seen.map((s) => s.steamSafetyValvesOpen))).toBe(1)
    expect(Math.max(...seen.map((s) => s.steamPressure))).toBeLessThan(86.1)
    expect(Math.max(...seen.map((s) => s.pressure))).toBeLessThan(165.5)
    expect(final.condenserShutOff).toBe(true)
    expect(final.end).toBeNull()
    expect(final.steamGeneratorLevel).toBeGreaterThan(25)
  }, 120_000)
})

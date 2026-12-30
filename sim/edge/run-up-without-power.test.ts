/**
 * A run-up from hot standby without reactor power, which is allowed (ADR 0021): the turbine takes more than the pumps
 * and the decay heat give. The coolant cools, the bypass shuts and rod withdrawal is blocked, and the turbine runs on.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: run-up from hot standby without reactor power", () => {
  it("reaches 3000 rpm and holds it while the coolant cools and withdrawal is blocked", () => {
    const seen: Snapshot[] = []
    const { final } = runScenario(SCENARIOS["run-up-without-power"], undefined, (s, second) => {
      seen[second] = s
    })
    const start = seen[0] as Snapshot

    expect(seen.find((s) => s.bypassOpening === 0)?.plantTime).toBeLessThan(5 * 60)
    expect(seen.find((s) => s.coolantAverage < 288)?.plantTime).toBeLessThan(10 * 60)
    for (const s of seen.slice(11 * 60)) expect(Math.abs(s.rotorSpeed - 3000)).toBeLessThanOrEqual(5)
    expect(final.turbineTripped).toBe(false)
    expect(final.scram).toBeNull()
    expect(final.bypassOpening).toBe(0)
    expect(final.condenserShutOffCause).toBeNull()
    expect(final.bypassMaxOpening).toBe(0)
    // About 0.8 K each minute on the way down
    const rate = ((seen[AT_SPEED] as Snapshot).coolantAverage - final.coolantAverage) / 15
    expect(rate).toBeGreaterThan(0.5)
    expect(rate).toBeLessThan(1)
    expect(start.coolantAverage - final.coolantAverage).toBeGreaterThan(15)
    // The shutdown bank tried at speed has not moved
    expect(final.rods.SA).toEqual(start.rods.SA)
    expect(final.alarms.map(({ id }) => id).sort()).toEqual(["coolant-cold", "pressure-low"])
  }, 120_000)
})

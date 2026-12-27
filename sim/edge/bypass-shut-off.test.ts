import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the bypass opened far at 10 %", () => {
  it("shuts off as the coolant gets too cold, and stays shut once it is warm again", () => {
    const seen = { shut: null as number | null, reopened: false }
    const { final } = runScenario(SCENARIOS["bypass-shut-off"], undefined, (s) => {
      if (s.bypassMaxOpening === 0) seen.shut ??= s.plantTime
      // Past the 5 s the valve takes to close
      if (seen.shut !== null && s.plantTime > seen.shut + 5) seen.reopened ||= s.bypassOpening > 0
    })
    // Measured: 34 s after the valve is opened
    expect(seen.shut).toBeLessThan(120)
    expect(seen.reopened).toBe(false)
    expect(final.coolantAverage).toBeGreaterThan(290.4)
    expect(final).toMatchObject({ bypassMaxOpening: 100, bypassDemand: 0, bypassOpening: 0 })
    // The steam has only the relief valves left
    expect(final.steamReliefValveOpening).toBeGreaterThan(0)
    expect(final.scram).toBeNull()
    expect(final.log.filter((entry) => entry.kind === "alarm").map((entry) => entry.text)).toEqual([
      // The colder coolant shrinks before the valve is shut
      "Alarm: Pressurizer pressure low",
      "Alarm: Steam relief valve open",
    ])
  }, 120_000)
})

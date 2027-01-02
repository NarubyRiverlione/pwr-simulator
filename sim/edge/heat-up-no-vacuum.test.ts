import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: heat up without a vacuum", () => {
  // Sixteen plant hours, stepped once
  it("warns once the coolant is warm enough for the bypass, and ends on the steam relief valves", () => {
    const seen = { warnedAt: null as number | null, opened: false }
    const { final } = runScenario(SCENARIOS["heat-up-no-vacuum"], undefined, (s) => {
      seen.opened ||= s.bypassOpening > 0
      if (s.alarms.some(({ id }) => id === "condenser-pressure-high")) seen.warnedAt ??= s.coolantAverage
    })

    expect(seen.opened).toBe(false)
    expect(seen.warnedAt).toBeGreaterThanOrEqual(290.4)
    expect(seen.warnedAt).toBeLessThan(290.5)
    expect(final).toMatchObject({ condenserShutOffCause: "vacuum", bypassMaxOpening: 0 })
    expect(final.status).toContain("BYPASS SHUT OFF: NO VACUUM")
    expect(final.steamReliefValveOpening).toBeGreaterThan(0)
    expect(final.steamPressure).toBeGreaterThan(78.6)
    expect(final.steamSafetyValvesOpen).toBe(0)
    expect(final.scram).toBeNull()
    expect(
      final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram").map(({ text }) => text),
    ).toEqual([
      "Alarm: RHR on, no heat-up",
      "Alarm: Condenser pressure high",
      "Alarm: Steam relief valve open",
    ])
  }, 600_000)
})

import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: heat up without the start-up feed pump", () => {
  // Fifteen plant hours, stepped once
  it("feeds nothing by itself, so that the level falls to its warning", () => {
    const seen = { fed: 0, warnedAt: null as number | null }
    runScenario(SCENARIOS["heat-up-no-feed"], undefined, (s) => {
      seen.fed = Math.max(seen.fed, s.feedwaterFlow)
      if (s.alarms.some(({ id }) => id === "steam-generator-low")) seen.warnedAt ??= s.plantTime
    })

    expect(seen.fed).toBe(0)
    // Measured: after 49976 s
    expect(seen.warnedAt).not.toBeNull()
  }, 600_000)
})

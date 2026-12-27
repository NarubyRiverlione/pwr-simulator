import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: presets swapped during a run", () => {
  it("starts over from each loaded preset", () => {
    const { final } = runScenario(SCENARIOS["preset-changes"])
    expect(final).toMatchObject({ preset: "hot-standby" })
    expect(final.coolantAverage).toBeCloseTo(291.8, 1)
    expect(final.plantTime).toBeCloseTo(300, 6)
  })
})

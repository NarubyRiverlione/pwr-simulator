import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the bypass left in manual while loading", () => {
  it("keeps its opening beside the turbine, so the reactor goes higher than the load asks", () => {
    let before: Snapshot | undefined
    const { final } = runScenario(SCENARIOS["bypass-manual-loading"], undefined, (s) => {
      if (s.plantTime === AT_SPEED) before = s
    })

    expect(final).toMatchObject({ bypassMode: "manual", breakerClosed: true, scram: null })
    expect(final.bypassOpening).toBeCloseTo((before as Snapshot).bypassOpening, 0)
    expect(final.turbineLoad).toBeCloseTo(20, 6)
    // Measured: 29.5 % reactor power, against 21.5 % with the bypass in automatic
    expect(final.power).toBeCloseTo(29.5, 0)
    expect(final.coolantAverage).toBeCloseTo(291.7 + 0.173 * 20, 0)
  }, 120_000)
})

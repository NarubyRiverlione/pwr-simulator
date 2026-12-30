import { describe, expect, it } from "vitest"
import { LOADED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: OPEN of the generator breaker at load", () => {
  it("is refused with the reason, and the turbine stays on the grid", () => {
    let refused: readonly string[] = []
    const { final } = runScenario(SCENARIOS["open-at-load"], undefined, (s) => {
      if (s.plantTime === LOADED + 1) refused = s.status
    })

    expect(refused).toContain("Breaker open refused: unload first")
    expect(final).toMatchObject({ breakerClosed: true, loadSetpoint: 20, rotorSpeed: 3000, scram: null })
    expect(final.turbineLoad).toBeCloseTo(20, 6)
    expect(final.log.map(({ text }) => text)).not.toContain("Generator breaker opened")
  }, 120_000)
})

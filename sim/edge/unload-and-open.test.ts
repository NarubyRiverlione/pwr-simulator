import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the turbine unloaded and the breaker opened", () => {
  it("opens at 5 % load, and the speed control holds 3000 rpm with the bypass taking the steam", () => {
    let last: Snapshot | undefined
    let open: Snapshot | undefined
    let fastest = 0
    const { final } = runScenario(SCENARIOS["unload-and-open"], undefined, (s) => {
      if (s.breakerClosed) last = s
      else if (last) open ??= s
      if (open) fastest = Math.max(fastest, Math.abs(s.rotorSpeed - 3000))
    })

    expect(last?.turbineLoad).toBeCloseTo(5, 1)
    expect(open).toMatchObject({ turbineTripped: false, turbineSpeedSetting: 3000, electricalOutput: 0 })
    expect(open).toMatchObject({ loadSetpoint: 5, loadRate: 1 })
    expect(fastest).toBeLessThan(5)
    expect(final.turbineSteamFlow).toBeCloseTo(19.8, 0)
    expect(final.bypassOpening).toBeGreaterThan(10)
    expect(final.steamPressure).toBeCloseTo(76.3, 0)
    expect(final.scram).toBeNull()
  }, 120_000)
})

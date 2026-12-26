import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the hotwell and the storage tank run empty", () => {
  it("makes up from the tank until that is empty, then drains the hotwell, and stops the feedwater", () => {
    let tankEmpty: Snapshot | undefined
    let hotwellEmpty: Snapshot | undefined
    const seen = { madeUp: 0, feedwaterAfter: 0, levelAfter: 0 }
    // The water balance is checked by the runner at every second
    const { final } = runScenario(SCENARIOS["condensate-runs-out"], undefined, (s) => {
      seen.madeUp = Math.max(seen.madeUp, s.makeupFlow)
      if (s.tankContent === 0) tankEmpty ??= s
      if (s.hotwellLevel === 0) hotwellEmpty ??= s
      if (!hotwellEmpty) return
      seen.feedwaterAfter = Math.max(seen.feedwaterAfter, s.feedwaterFlow)
      seen.levelAfter = Math.max(seen.levelAfter, s.hotwellLevel)
    })

    expect(seen.madeUp).toBeGreaterThan(250)
    const tank = tankEmpty as Snapshot
    const hotwell = hotwellEmpty as Snapshot
    expect(tank.hotwellLevel).toBeGreaterThan(10)
    expect(hotwell.plantTime).toBeGreaterThan(tank.plantTime + 60)
    // Nothing comes in any more, so nothing goes on to the steam generators
    expect(seen.feedwaterAfter).toBe(0)
    expect(seen.levelAfter).toBe(0)
    expect(final.makeupFlow).toBe(0)
    expect(final.steamFlow).toBeGreaterThan(100)
    expect(final.steamWater.held).toBeLessThan(hotwell.steamWater.held - 50_000)
    // More than the quarter at which the session of a later ticket ends
    expect(final.steamWater.held).toBeGreaterThan(55_000)
    expect(final.condensate.lost).toBeGreaterThan(1_900_000)
    expect(final.end).toBeNull()
  }, 30_000)
})

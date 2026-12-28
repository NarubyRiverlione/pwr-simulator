import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the hotwell and the storage tank run empty", () => {
  it("makes up from the tank until that is empty, then drains the hotwell and the deaerator until the trip stops the feedwater, until the steam generators are dry", () => {
    let tankEmpty: Snapshot | undefined
    let hotwellEmpty: Snapshot | undefined
    let tripped: Snapshot | undefined
    const seen = { madeUp: 0, feedwaterAfter: 0, levelAfter: 0 }
    // The water balance is checked by the runner at every second
    const { final } = runScenario(SCENARIOS["condensate-runs-out"], undefined, (s) => {
      seen.madeUp = Math.max(seen.madeUp, s.makeupFlow)
      if (s.tankContent === 0) tankEmpty ??= s
      if (s.hotwellLevel === 0) hotwellEmpty ??= s
      if (s.feedPumpsTripped !== null) tripped ??= s
      if (hotwellEmpty) seen.levelAfter = Math.max(seen.levelAfter, s.hotwellLevel)
      if (tripped) seen.feedwaterAfter = Math.max(seen.feedwaterAfter, s.feedwaterFlow)
    })

    expect(seen.madeUp).toBeGreaterThan(250)
    const tank = tankEmpty as Snapshot
    const hotwell = hotwellEmpty as Snapshot
    expect(tank.hotwellLevel).toBeGreaterThan(10)
    // Measured: the tank after 1 h 55 min, the hotwell 7 minutes later
    expect(tank.plantTime / 60).toBeCloseTo(115, -1)
    expect((hotwell.plantTime - tank.plantTime) / 60).toBeCloseTo(7, 0)
    expect(hotwell.plantTime).toBeGreaterThan(tank.plantTime + 60)
    // The feedwater lives on the deaerator for a while yet
    expect((tripped as Snapshot).plantTime).toBeGreaterThan(hotwell.plantTime + 600)
    // Nothing comes in any more, so nothing goes on to the steam generators
    expect(seen.feedwaterAfter).toBe(0)
    expect(seen.levelAfter).toBe(0)
    expect(final.makeupFlow).toBe(0)
    expect(final.steamFlow).toBeGreaterThan(100)
    expect(final.steamWater.held).toBeLessThan(hotwell.steamWater.held - 50_000)
    // The water and the steam with it: the limit is on the water alone
    expect(final.steamWater.held).toBeGreaterThan(55_000)
    expect(final.condensate.lost).toBeGreaterThan(1_900_000)
    // Ends as dry, with less than a quarter of the 220 t of water of no load, and by no other limit
    // The level scrams the reactor on the way down
    expect(final.scram).toBe("steam generator level low")
    expect(final.end?.limit).toBe("dry")
    expect(final.end?.value).toBeLessThan(55)
    expect(final.end?.value).toBeGreaterThan(54.9)
    expect(final.end?.time).toBe(final.plantTime)
    expect(final.end?.time).toBeGreaterThan(hotwell.plantTime + 60)
    expect(final.log.at(-1)?.text).toBe("Session ended: Steam generators dry, 55.0 t of water left")
  }, 120_000)
})

/**
 * The long whole-plant runs of src/engine/condensatePumps.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { createEngine } from "../../../src/engine/engine.ts"
import type { Engine } from "../../../src/engine/engine.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

describe("condensate pumps", () => {
  it("give nothing from an empty hotwell, and the deaerator stays low", () => {
    // The steam all goes to the atmosphere, and the hotwell is not made up
    const engine = createEngine("power-10")
    // So that nothing feeds once the trip has stopped the feed pumps
    engine.send({ type: "switchStartUpFeedPump", position: "off" })
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "shut" })
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "setBypassOpening", percent: 0 })
    const { hotwellLevel, deaeratorLevel, feedwaterFlow, condensatePumps } = run(engine, 6000)
    expect(condensatePumps).toContain(true)
    expect(hotwellLevel).toBeCloseTo(0, 6)
    expect(deaeratorLevel).toBeLessThan(10)
    expect(feedwaterFlow).toBe(0)
  }, 30_000)
})

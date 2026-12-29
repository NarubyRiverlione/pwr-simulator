/**
 * The figures of the plant at 10 % power that were once checked by hand on the board: steady, and with more steam
 * taken through the bypass.
 */
import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

describe("10 % power", () => {
  it("is steady with the bypass about a fifth open and the condenser at 23 mbar", () => {
    const snapshot = run(createEngine("power-10"), 600)
    expect(snapshot.steamPressure).toBeCloseTo(76.3, 1)
    expect(snapshot.steamFlow).toBeCloseTo(158, 0)
    expect(snapshot.bypassOpening).toBeCloseTo(21, 0)
    expect(snapshot.condenserPressure).toBeCloseTo(23, 0)
    expect(snapshot.condenserTemperature).toBeCloseTo(15, 0)
    expect(snapshot.coolingWaterFlow).toBe(51.5)
  })

  it("follows the bypass opened from 21 to 30 % with its power, no rod moved", () => {
    const engine = createEngine("power-10")
    const before = engine.snapshot()
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "setBypassOpening", percent: 30 })
    const after = run(engine, 900)
    expect(before.coolantAverage).toBeCloseTo(294, 0)
    expect(after.power).toBeCloseTo(13.7, 0)
    expect(after.coolantAverage).toBeCloseTo(291.6, 0)
    expect(after.rods).toEqual(before.rods)
  })
})

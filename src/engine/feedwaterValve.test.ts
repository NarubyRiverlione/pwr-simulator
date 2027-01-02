import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import type { PresetId } from "./presets.ts"
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { createFeedwaterValve, FEEDWATER_VALVE_FLOW } from "./feedwaterValve.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

const open = (engine: Engine, percent: number) => engine.send({ type: "setFeedwaterValveOpening", percent })

const byHand = (preset: PresetId) => {
  const engine = createEngine(preset)
  engine.send({ type: "setFeedwaterValveMode", mode: "manual" })
  return engine
}

describe("feedwater valve", () => {
  it("asks for 120 % of full-load flow fully open, and in proportion to its opening", () => {
    expect(FEEDWATER_VALVE_FLOW).toBeCloseTo(1.2 * FULL_LOAD_STEAM, 9)
    const valve = createFeedwaterValve(0)
    valve.setMode("manual")
    expect(valve.demand()).toBe(0)
    expect(valve.setOpening(100)).toBeNull()
    expect(valve.demand()).toBe(FEEDWATER_VALVE_FLOW)
    valve.setOpening(0.1)
    expect(valve.demand()).toBeCloseTo(FEEDWATER_VALVE_FLOW / 1000, 9)
  })

  it.each([-0.1, 100.1, Number.NaN])("refuses an opening of %f %%", (percent) => {
    const engine = byHand("power-10")
    const start = engine.snapshot().feedwaterValveOpening
    expect(open(engine, percent)).toEqual({
      ok: false,
      reason: "Feedwater valve refused: not from 0 to 100 %",
    })
    expect(engine.snapshot().feedwaterValveOpening).toBe(start)
  })

  it("logs one opening for a turn of the knob", () => {
    const engine = byHand("cold-shutdown")
    for (const percent of [0.1, 0.2, 5.3])
      engine.send({ type: "setFeedwaterValveOpening", percent, held: true })
    engine.send({ type: "releaseFeedwaterKnob" })
    expect(engine.snapshot().log.map(({ text }) => text)).toEqual([
      "Reactor tripped at start: steam generator level low",
      "Feedwater valve manual",
      "Feedwater valve set to 5.3 %",
    ])
  })

  it("keeps its flow whatever the steam flow and the steam pressure do", () => {
    const engine = byHand("power-10")
    const start = engine.snapshot()
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "setBypassOpening", percent: 30 })
    const later = run(engine, 120)
    expect(later.steamPressure).not.toBeCloseTo(start.steamPressure, 0)
    expect(later.steamFlow).not.toBeCloseTo(start.steamFlow, 0)
    expect(later.feedwaterValveOpening).toBe(start.feedwaterValveOpening)
    expect(later.feedPumpFlow).toBeCloseTo(start.feedPumpFlow, 9)
  })

  it("gives no more than the running feed pumps", () => {
    const engine = byHand("power-10")
    open(engine, 100)
    expect(run(engine, 1).feedPumpFlow).toBeCloseTo(0.67 * FULL_LOAD_STEAM, 6)
    engine.send({ type: "switchFeedPump", pump: 0, on: false })
    expect(run(engine, 1).feedPumpFlow).toBe(0)
  })
})

import { describe, expect, it } from "vitest"
import { createCondensatePumps } from "./condensatePumps.ts"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { VALVE_FLOW } from "./hotwell.ts"

const OFF = [false, false, false]
const HALF = FULL_LOAD_STEAM / 2

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

describe("condensate pumps", () => {
  it("pass half of full-load flow each", () => {
    const pumps = createCondensatePumps(OFF)
    expect(pumps.capacity()).toBe(0)
    for (const [pump, running] of [1, 2, 3].entries()) {
      expect(pumps.switchPump(pump, true)).toBeNull()
      expect(pumps.capacity()).toBe(running * HALF)
    }
    pumps.switchPump(1, false)
    expect(pumps.readout().condensatePumps).toEqual([true, false, true])
    expect(pumps.running(1)).toBe(false)
  })

  it.each([-1, 3, 0.5])("has no pump %f", (pump) => {
    const pumps = createCondensatePumps(OFF)
    expect(pumps.switchPump(pump, true)).toBe(`No condensate pump ${pump + 1}`)
    expect(pumps.capacity()).toBe(0)
  })

  it.each([
    ["cold-shutdown", 0],
    ["hot-standby", 1],
    ["critical", 1],
    ["power-1", 1],
    ["power-10", 1],
    ["power-100", 2],
  ] as const)("runs in %s: %i", (preset, running) => {
    const { condensatePumps } = createEngine(preset).snapshot()
    expect(condensatePumps).toEqual([0, 1, 2].map((pump) => pump < running))
  })

  it("are started and stopped by hand at once, also cold, and each change is logged", () => {
    const engine = createEngine("cold-shutdown")
    for (const on of [true, true, false])
      expect(engine.send({ type: "switchCondensatePump", pump: 2, on })).toEqual({ ok: true })
    expect(engine.snapshot().log.map(({ text }) => text)).toEqual([
      "Started condensate pump 3",
      "Stopped condensate pump 3",
    ])
    expect(engine.send({ type: "switchCondensatePump", pump: 3, on: true })).toEqual({
      ok: false,
      reason: "No condensate pump 4",
    })
  })

  it("leave the feed pumps to their trip while none runs, and with one the deaerator fills again", () => {
    const engine = createEngine("power-10")
    // So that nothing feeds once the trip has stopped the feed pumps
    engine.send({ type: "switchStartUpFeedPump", position: "off" })
    engine.send({ type: "switchCondensatePump", pump: 0, on: false })
    // The deaerator carries the feedwater for about 26 minutes
    expect(run(engine, 60)).toMatchObject({ deaeratorFlow: 0 })
    expect(engine.snapshot().feedwaterFlow).toBeGreaterThan(0)
    const stopped = run(engine, 1740)
    expect(stopped.deaeratorLevel).toBeCloseTo(10, 0)
    expect(stopped.feedPumps).toEqual([false, false])
    expect(stopped.feedwaterFlow).toBe(0)
    expect(stopped.steamFlow).toBeGreaterThan(0)
    engine.send({ type: "switchCondensatePump", pump: 1, on: true })
    expect(run(engine, 120).deaeratorLevel).toBeGreaterThan(12)
    engine.send({ type: "switchFeedPump", pump: 0, on: true })
    expect(run(engine, 10).feedwaterFlow).toBeGreaterThan(0)
  })

  it("never let the deaerator valve, also while the deaerator runs low, above what they pass", () => {
    // At full load one pump cannot keep up, and the deaerator trips the feed pumps within about 4 minutes
    const engine = createEngine("power-100")
    // So that nothing feeds once the trip has stopped the feed pumps
    engine.send({ type: "switchStartUpFeedPump", position: "off" })
    engine.send({ type: "switchCondensatePump", pump: 1, on: false })
    for (let second = 0; second < 360; second++) {
      expect(run(engine, 1).deaeratorFlow).toBeLessThanOrEqual(HALF)
    }
    expect(engine.snapshot()).toMatchObject({ feedPumps: [false, false], feedwaterFlow: 0 })
  })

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

  it("are needed to reject, also with the switch on OPEN", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "open" })
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "open" })
    engine.send({ type: "switchCondensatePump", pump: 0, on: false })
    expect(run(engine, 1).rejectFlow).toBe(0)
  })

  // Makeup open gives the full tank room for what is rejected
  it.each([
    // Full load on two pumps leaves less than the reject valve passes
    ["power-100", (deaerator: number) => 2 * HALF - deaerator],
    ["power-10", () => VALVE_FLOW],
  ] as const)("give reject what the deaerator valve leaves, at %s", (preset, expected) => {
    const engine = createEngine(preset)
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "open" })
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "open" })
    // Long enough for the steam relief valves to open at full load
    const { rejectFlow, deaeratorFlow } = run(engine, 300)
    expect(rejectFlow).toBeCloseTo(expected(deaeratorFlow), 6)
    expect(rejectFlow).toBeLessThanOrEqual(VALVE_FLOW)
  })
})

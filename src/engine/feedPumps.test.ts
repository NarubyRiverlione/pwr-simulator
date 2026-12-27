import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { createFeedPumps } from "./feedPumps.ts"
import { FULL_LOAD_STEAM } from "./feedwater.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

const stop = (engine: Engine) => engine.send({ type: "switchFeedPump", pump: 0, on: false })

describe("feed pumps", () => {
  it("pass 67 % of full-load flow each", () => {
    const pumps = createFeedPumps([false, false])
    expect(pumps.capacity()).toBe(0)
    expect(pumps.switchPump(0, true)).toBeNull()
    expect(pumps.capacity()).toBeCloseTo(0.67 * FULL_LOAD_STEAM, 9)
    pumps.switchPump(1, true)
    expect(pumps.capacity()).toBeCloseTo(1.34 * FULL_LOAD_STEAM, 9)
    expect(pumps.switchPump(2, true)).toBe("No feed pump 3")
    expect(pumps.readout().feedPumps).toEqual([true, true])
  })

  it.each([
    ["cold-shutdown", 0, false],
    ["hot-standby", 0, true],
    ["critical", 0, true],
    ["power-1", 0, true],
    ["power-10", 1, false],
    ["power-100", 2, false],
  ] as const)("runs in %s: %i, with the start-up feed pump: %s", (preset, running, startUp) => {
    const snapshot = createEngine(preset).snapshot()
    expect(snapshot.feedPumps).toEqual([0, 1].map((pump) => pump < running))
    expect(snapshot.startUpFeedPump).toBe(startUp)
    expect(snapshot.startUpFeedFlow > 0).toBe(startUp)
    expect(snapshot.feedwaterValveOpening > 0).toBe(running > 0)
  })

  it("are started and stopped by hand at once, also cold, and each change is logged", () => {
    const engine = createEngine("cold-shutdown")
    for (const on of [true, true, false])
      expect(engine.send({ type: "switchFeedPump", pump: 1, on })).toEqual({ ok: true })
    expect(engine.snapshot().log.map(({ text }) => text)).toEqual([
      "Started feed pump 2",
      "Stopped feed pump 2",
    ])
    expect(engine.send({ type: "switchFeedPump", pump: 2, on: true })).toEqual({
      ok: false,
      reason: "No feed pump 3",
    })
  })

  it("limit the feedwater to what the running ones pass", () => {
    const engine = createEngine("power-100")
    stop(engine)
    const snapshot = run(engine, 120)
    expect(snapshot.feedPumpFlow).toBeCloseTo(0.67 * FULL_LOAD_STEAM, 6)
    expect(snapshot.feedwaterFlow).toBe(snapshot.feedPumpFlow)
  })

  it("pass nothing from an empty deaerator", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "switchDeaeratorValve", position: "shut" })
    const snapshot = run(engine, 1800)
    expect(snapshot.deaeratorLevel).toBe(0)
    expect(snapshot.feedPumpFlow).toBe(0)
    expect(snapshot.feedPumps).toEqual([true, false])
  })

  it("without one running give no water and leave the deaerator alone", () => {
    const engine = createEngine("power-10")
    stop(engine)
    const snapshot = run(engine, 60)
    expect(snapshot.feedwaterFlow).toBe(0)
    expect(snapshot.feedwaterHeating).toBe(0)
    expect(snapshot.deaeratorLevel).toBeCloseTo(50, 0)
  })
})

import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
import { WATER_HEAT } from "./hotwell.ts"
import { createStartUpFeedPump } from "./startUpFeedPump.ts"
import { feedwaterAdmitted } from "./steamGenerator.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

// MJ by which the secondary side's balance is off
const gap = ({ secondaryEnergy: e }: Snapshot) =>
  e.primary +
  e.feedwaterHeating +
  e.makeup +
  e.startUpFeed -
  (e.coolingWater + e.reject + e.atmosphere + e.uncooled) -
  e.stored

const feed = (engine: Engine, flow: number) => {
  engine.send({ type: "switchStartUpFeedPump", position: "on" })
  engine.send({ type: "setStartUpFeedMode", mode: "manual" })
  engine.send({ type: "setStartUpFeedFlow", flow })
}

const valveByHand = (engine: Engine) => engine.send({ type: "setFeedwaterValveMode", mode: "manual" })

const stopFeedPump = (engine: Engine) => engine.send({ type: "switchFeedPump", pump: 0, on: false })

describe("start-up feed pump", () => {
  it("asks for nothing while off, and for what is set while on", () => {
    const pump = createStartUpFeedPump("on")
    pump.setMode("manual")
    expect(pump.setFlow(12.5)).toBeNull()
    pump.switch("off")
    expect(pump.demand()).toBe(0)
    pump.switch("on")
    expect(pump.demand()).toBe(12.5)
  })

  it("refuses the mode and the flow while off, and keeps both", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "switchStartUpFeedPump", position: "on" })
    engine.send({ type: "setStartUpFeedMode", mode: "manual" })
    engine.send({ type: "setStartUpFeedFlow", flow: 5 })
    engine.send({ type: "switchStartUpFeedPump", position: "off" })
    const before = engine.snapshot()
    const mode = "Start-up feed flow mode refused: the pump is off"
    for (const next of ["automatic", "manual"] as const)
      expect(engine.send({ type: "setStartUpFeedMode", mode: next })).toEqual({ ok: false, reason: mode })
    expect(engine.snapshot().status).toContain(mode)
    const flow = "Start-up feed flow refused: the pump is off"
    expect(engine.send({ type: "setStartUpFeedFlow", flow: 10 })).toEqual({ ok: false, reason: flow })
    expect(engine.snapshot().status).toContain(flow)
    expect(engine.snapshot().startUpFeedMode).toBe("manual")
    expect(engine.snapshot().startUpFeedSetting).toBe(before.startUpFeedSetting)
    expect(engine.snapshot().log).toEqual(before.log)
  })

  it.each([-0.1, 30.1, Number.NaN])("refuses a flow of %f kg/s", (flow) => {
    const pump = createStartUpFeedPump("on")
    pump.setMode("manual")
    expect(pump.setFlow(flow)).toBe("Start-up feed flow refused: not from 0 to 30 kg/s")
    expect(pump.demand()).toBe(0)
  })

  it("logs each switching, and one flow for a turn of the knob", () => {
    const engine = createEngine("power-10")
    // The preset has it on standby
    engine.send({ type: "setStartUpFeedMode", mode: "manual" })
    for (const position of ["on", "on"] as const) engine.send({ type: "switchStartUpFeedPump", position })
    for (const flow of [0.1, 0.2, 5.3]) engine.send({ type: "setStartUpFeedFlow", flow, held: true })
    engine.send({ type: "releaseStartUpFeedKnob" })
    engine.send({ type: "switchStartUpFeedPump", position: "off" })
    expect(engine.send({ type: "setStartUpFeedFlow", flow: 31 }).ok).toBe(false)
    expect(engine.snapshot().log.map(({ text }) => text)).toEqual([
      "Start-up feed flow manual",
      "Start-up feed pump switched to ON",
      "Start-up feed flow set to 5.3 kg/s",
      "Start-up feed pump switched to OFF",
    ])
  })

  it("feeds from the storage tank at 12 °C, and counts in the water and energy balances", () => {
    const engine = createEngine("hot-standby")
    stopFeedPump(engine)
    const start = engine.snapshot()
    feed(engine, 20)
    const snapshot = run(engine, 600)

    expect(snapshot.startUpFeedFlow).toBe(20)
    expect(snapshot.feedwaterFlow).toBe(20)
    expect(snapshot.feedPumpFlow).toBe(0)
    const fed = snapshot.steamWater.fed - start.steamWater.fed
    expect(fed).toBeCloseTo(12_000, 3)
    expect(start.condensate.tank - snapshot.condensate.tank).toBeCloseTo(fed, 3)
    expect(snapshot.secondaryEnergy.startUpFeed).toBeCloseTo((fed * WATER_HEAT * 12) / 1000, 3)
    expect(Math.abs(gap(snapshot) - gap(start))).toBeLessThan(1)
    expect(snapshot.feedwaterHeating).toBe(0)
  })

  it("adds to what the feedwater valve passes", () => {
    const engine = createEngine("power-10")
    valveByHand(engine)
    const valve = engine.snapshot().feedPumpFlow
    feed(engine, 30)
    const snapshot = run(engine, 60)
    expect(snapshot.startUpFeedFlow).toBe(30)
    expect(snapshot.feedPumpFlow).toBeCloseTo(valve, 9)
    expect(snapshot.feedwaterFlow).toBeCloseTo(valve + 30, 9)
  })

  // The trip on high level stops both paths long before, so only the rule itself can be tried
  it("gives no water at a level of 100 %, and neither do the feed pumps", () => {
    expect(feedwaterAdmitted(30, 99.9)).toBe(30)
    expect(feedwaterAdmitted(30, 100)).toBe(0)
  })
})

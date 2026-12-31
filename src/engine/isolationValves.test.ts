import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
import { createIsolationValves } from "./isolationValves.ts"
import { PRESETS } from "./presets.ts"
import type { PresetId } from "./presets.ts"

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
  return engine.snapshot()
}
const valves = (engine: Engine, open: boolean) => engine.send({ type: "switchIsolationValves", open })

// MJ that came in less what left and what is stored
const energyGap = ({ secondaryEnergy: e }: Snapshot) =>
  e.primary +
  e.feedwaterHeating +
  e.feedPumps +
  e.makeup +
  e.startUpFeed -
  e.coolingWater -
  e.reject -
  e.atmosphere -
  e.uncooled -
  e.stored

// kg of the secondary side, with what left it
const water = ({ steamWater, condensate, deaeratorWater }: Snapshot) =>
  steamWater.held + deaeratorWater + condensate.hotwell + condensate.tank + condensate.lost

const alarmIds = ({ alarms }: Snapshot) => alarms.map(({ id }) => id)

describe("the switch of the main steam isolation valves", () => {
  it("travels in 5 seconds, turns back half way, and logs each switching once", () => {
    const log: string[] = []
    const isolation = createIsolationValves(false, (text) => log.push(text))
    const travel = (seconds: number) => {
      for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) isolation.step(STEP_SECONDS)
      return isolation.readout()
    }
    isolation.switch(false)
    isolation.switch(true)
    isolation.switch(true)
    expect(travel(2)).toEqual({ isolationValves: true, isolationValveOpening: 40 })
    expect(travel(3).isolationValveOpening).toBe(100)
    expect(travel(1).isolationValveOpening).toBe(100)
    isolation.switch(false)
    expect(travel(4).isolationValveOpening).toBeCloseTo(20, 6)
    isolation.switch(true)
    expect(travel(1).isolationValveOpening).toBeCloseTo(40, 6)
    isolation.switch(false)
    expect(travel(5)).toEqual({ isolationValves: false, isolationValveOpening: 0 })
    expect(log).toEqual([
      "Opened main steam isolation valves",
      "Shut main steam isolation valves",
      "Opened main steam isolation valves",
      "Shut main steam isolation valves",
    ])
  })

  it.each(Object.keys(PRESETS) as PresetId[])("is as the preset %s has it", (preset) => {
    const engine = createEngine(preset)
    const open = preset !== "cold-shutdown"
    const expected = { isolationValves: open, isolationValveOpening: open ? 100 : 0 }
    expect(engine.snapshot()).toMatchObject(expected)
    expect(run(engine, 10)).toMatchObject(expected)
  })

  it("comes back to the preset's on a load", () => {
    const engine = createEngine("hot-standby")
    valves(engine, false)
    run(engine, 10)
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    expect(engine.snapshot().isolationValveOpening).toBe(100)
  })

  it("is logged by the engine", () => {
    const engine = createEngine()
    expect(valves(engine, true)).toEqual({ ok: true })
    expect(engine.snapshot().log.map(({ text }) => text)).toContain("Opened main steam isolation valves")
  })
})

describe("behind shut isolation valves", () => {
  it("passes nothing through the bypass, which keeps its mode and opening in automatic", () => {
    const engine = createEngine("power-10")
    const before = engine.snapshot()
    valves(engine, false)
    const shut = run(engine, 120)
    expect(shut.bypassMode).toBe("automatic")
    expect(shut.bypassOpening).toBe(before.bypassOpening)
    expect(shut.steamPressure).toBeGreaterThan(before.steamPressure + 1)
    // What still leaves goes out of the relief valves, which are before the isolation valves
    expect(shut.steamReliefValveOpening).toBeGreaterThan(0)
    const later = run(engine, 60)
    expect(later.secondaryEnergy.coolingWater).toBeCloseTo(shut.secondaryEnergy.coolingWater, 6)
    expect(later.secondaryEnergy.atmosphere).toBeGreaterThan(shut.secondaryEnergy.atmosphere)
  })

  it("keeps the opening asked for by hand, and reads no bypass limit and no warning of it", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "setBypassOpening", percent: 100 })
    valves(engine, false)
    const shut = run(engine, 120)
    expect(shut).toMatchObject({ bypassMode: "manual", bypassDemand: 100, bypassOpening: 100 })
    expect(shut.bypassLimit).toBe(0)
    expect(shut.bypassHeatZones).toEqual([])
    expect(shut.steamPressure).toBeGreaterThan(shut.bypassSetpoint)
    expect(alarmIds(shut)).not.toContain("bypass-at-limit")
    expect(alarmIds(shut)).not.toContain("bypass-near-limit")
  })

  it("passes through the bypass again once open, and warns of nothing while they travel", () => {
    const engine = createEngine("hot-standby")
    valves(engine, false)
    run(engine, 60)
    valves(engine, true)
    // The lost gland seals of the shut time are still listed
    engine.send({ type: "acknowledge" })
    for (let second = 0; second < 5; second++) expect(alarmIds(run(engine, 1))).toEqual([])
    const open = run(engine, 600)
    expect(open.bypassLimit).toBeGreaterThan(40)
    expect(Math.abs(open.steamPressure - open.bypassSetpoint)).toBeLessThan(0.5)
  })

  it("still shuts the bypass off on a condenser without cooling water", () => {
    const engine = createEngine("power-10")
    valves(engine, false)
    run(engine, 10)
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchCoolingWaterPump", pump, on: false })
    expect(run(engine, 10).bypassOpening).toBe(0)
  })

  it("loses the gland seals, with the warning, and has them again once open", () => {
    const engine = createEngine("hot-standby")
    valves(engine, false)
    // Still sealed while they travel
    expect(run(engine, 4).glandSteamPressure).toBe(100)
    const shut = run(engine, 2)
    expect(shut).toMatchObject({ glandSteam: true, glandSteamPressure: 0 })
    expect(alarmIds(shut)).toContain("gland-seal-lost")
    expect(run(engine, 600).condenserPressure).toBeGreaterThan(
      createEngine("hot-standby").snapshot().condenserPressure,
    )
    valves(engine, true)
    engine.send({ type: "acknowledge" })
    const open = run(engine, 1)
    expect(open.glandSteamPressure).toBe(100)
    expect(alarmIds(open)).not.toContain("gland-seal-lost")
  })

  it("passes no steam at all from a heated plant that never opened them", () => {
    const engine = createEngine("cold-shutdown")
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    valves(engine, false)
    const later = run(engine, 600)
    expect(later.steamFlow).toBeLessThan(50)
    expect(later.glandSteamPressure).toBe(0)
  })
})

describe("the balances through the travel of the isolation valves", () => {
  it.each(["power-10", "power-100"] as const)(
    "keeps water and energy of %s closed, shutting and opening",
    (preset) => {
      const engine = createEngine(preset)
      const before = run(engine, 60)
      const check = (seconds: number) => {
        for (let step = 0; step < seconds / STEP_SECONDS; step++) {
          const now = run(engine, STEP_SECONDS)
          expect(Math.abs(water(now) - water(before))).toBeLessThan(0.01)
          expect(Math.abs(energyGap(now) - energyGap(before))).toBeLessThan(0.01)
        }
      }
      valves(engine, false)
      check(8)
      valves(engine, true)
      check(8)
    },
  )
})

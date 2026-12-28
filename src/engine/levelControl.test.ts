import { describe, expect, it } from "vitest"
import { bypassFlow } from "./bypass.ts"
import { createEngine } from "./engine.ts"
import type { Command, Engine, Snapshot } from "./engine.ts"
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { FEEDWATER_VALVE_FLOW } from "./feedwaterValve.ts"
import { createLevelControl, LEVEL_GAIN } from "./levelControl.ts"
import type { PresetId } from "./presets.ts"

const HOUR = 3600

const run = (engine: Engine, seconds: number, watch: (now: Snapshot) => void = () => undefined) => {
  for (let second = 0; second < seconds; second++) {
    for (let i = 0; i < 10; i++) engine.step()
    watch(engine.snapshot())
  }
  return engine.snapshot()
}

const mode = (engine: Engine, next: "automatic" | "manual") =>
  engine.send({ type: "setFeedwaterValveMode", mode: next })

const still = { level: 44, programmed: 44, least: 0, most: 3000 }

describe("level control", () => {
  it("asks for the steam flow, and 3.3 % of full-load flow for each percent under the program", () => {
    expect(LEVEL_GAIN).toBeCloseTo(0.033 * FULL_LOAD_STEAM, 9)
    const control = createLevelControl(44, 44)
    expect(control.step({ ...still, steam: 500 }, 0.1)).toBeCloseTo(500, 9)
    expect(control.step({ ...still, steam: 700 }, 0.1)).toBeCloseTo(700, 9)
  })

  it("starts again from the flow it is given", () => {
    const control = createLevelControl(43, 44)
    control.startFrom(800)
    expect(control.step({ ...still, steam: 500, level: 43 }, 0.1)).toBeCloseTo(800, 0)
  })

  it("sees the level and the programmed level with a lag of 5 s", () => {
    for (const change of [{ level: 43 }, { programmed: 45 }]) {
      const control = createLevelControl(44, 44)
      let asked = 0
      for (let i = 0; i < 50; i++) asked = control.step({ ...still, steam: 500, ...change }, 0.1)
      expect((asked - 500) / LEVEL_GAIN).toBeCloseTo(0.64, 1)
    }
  })

  it("adds the error again in 200 s", () => {
    const control = createLevelControl(43, 44)
    let asked = 0
    for (let i = 0; i < 2000; i++) asked = control.step({ ...still, steam: 500, level: 43 }, 0.1)
    // Once for the error itself and once from the integral of 200 s
    expect(asked).toBeCloseTo(500 + 2 * LEVEL_GAIN, 0)
  })

  it.each([
    ["more", { level: 40, least: 0, most: 500 }],
    ["less", { level: 48, least: 500, most: 3000 }],
  ])("stops its integral while no %s can be given", (_, limits) => {
    const control = createLevelControl(limits.level, 44)
    let first = 0
    let last = 0
    for (let i = 0; i < 2000; i++) {
      last = control.step({ ...still, ...limits, steam: 500 }, 0.1)
      first ||= last
    }
    expect(last).toBeCloseTo(first, 6)
  })
})

describe("feedwater valve in automatic", () => {
  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10", "power-100"] as PresetId[])(
    "is how %s starts",
    (preset) => expect(createEngine(preset).snapshot().feedwaterValveMode).toBe("automatic"),
  )

  it("refuses the knob", () => {
    const engine = createEngine("power-10")
    expect(engine.send({ type: "setFeedwaterValveOpening", percent: 20 })).toEqual({
      ok: false,
      reason: "Feedwater valve refused: the valve is in automatic",
    })
  })

  it("keeps the opening at a switch to manual, and starts from the present flow at one back", () => {
    const engine = createEngine("power-10")
    const start = run(engine, 10)
    mode(engine, "manual")
    expect(run(engine, 1).feedwaterValveOpening).toBe(start.feedwaterValveOpening)
    engine.send({ type: "setFeedwaterValveOpening", percent: 12 })
    const before = run(engine, 1)
    mode(engine, "automatic")
    engine.step()
    expect(engine.snapshot().feedwaterValveOpening).toBeCloseTo(before.feedwaterValveOpening, 1)
    const log = engine.snapshot().log.map(({ text }) => text)
    expect(log).toContain("Feedwater valve manual")
    expect(log).toContain("Feedwater valve automatic")
  })

  it("takes 5 s for its full travel and shuts while no feed pump runs", () => {
    const engine = createEngine("power-10")
    const start = engine.snapshot().feedwaterValveOpening
    engine.send({ type: "switchFeedPump", pump: 0, on: false })
    engine.step()
    expect(start - engine.snapshot().feedwaterValveOpening).toBeCloseTo(2, 9)
    expect(run(engine, 5).feedwaterValveOpening).toBe(0)
  })

  it("gives what is asked less what the start-up feed pump gives by hand", () => {
    const engine = createEngine("power-10")
    const commands: Command[] = [
      { type: "setStartUpFeedMode", mode: "manual" },
      { type: "setStartUpFeedFlow", flow: 30 },
      { type: "switchStartUpFeedPump", position: "on" },
    ]
    for (const command of commands) engine.send(command)
    const later = run(engine, HOUR / 2)
    expect(later.startUpFeedFlow).toBe(30)
    expect(later.feedPumpFlow).toBeCloseTo(later.steamFlow - 30, 0)
    expect(later.feedwaterValveOpening).toBeCloseTo((later.feedPumpFlow / FEEDWATER_VALVE_FLOW) * 100, 6)
    expect(Math.abs(later.steamGeneratorLevel - later.programmedLevel)).toBeLessThan(1)
  })

  it("keeps the 10 % preset within 1 % of its program for an hour", () => {
    let off = 0
    const engine = createEngine("power-10")
    run(engine, HOUR, (now) => {
      off = Math.max(off, Math.abs(now.steamGeneratorLevel - now.programmedLevel))
    })
    expect(off).toBeLessThan(1)
  })

  it("takes a load step from 10 to 30 % and back without a level warning", () => {
    const engine = createEngine("power-10")
    const start = engine.snapshot()
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "selectRods", selection: "sequence" })
    let steam = start.steamFlow
    let lowest = start.steamGeneratorLevel
    let highest = lowest
    const warned = new Set<string>()
    // The operator sets the bypass to the steam flow wanted and holds the coolant with the rods, as a bare step would
    // cool it until the bypass shuts off
    const operate = (now: Snapshot) => {
      for (const scram of now.blockableScrams)
        if (!now.blockedScrams.includes(scram) && scram !== "source-range")
          engine.send({ type: "blockScram", scram, on: true })
      const percent = Math.min((100 * steam) / bypassFlow(1, now.steamPressure), 100)
      engine.send({ type: "setBypassOpening", percent })
      const off = now.coolantAverage - start.coolantAverage
      const direction = off < -1 ? "out" : off > 1 ? "in" : null
      if (direction === null) engine.send({ type: "releaseRods" })
      else if (now.lever !== direction) engine.send({ type: "moveRods", direction })
      lowest = Math.min(lowest, now.steamGeneratorLevel)
      highest = Math.max(highest, now.steamGeneratorLevel)
      for (const { id } of now.alarms) warned.add(id)
    }
    steam = 3 * start.steamFlow
    const up = run(engine, HOUR / 2, operate)
    expect(up.steamFlow).toBeCloseTo(steam, -1)
    expect(up.scram).toBeNull()
    steam = start.steamFlow
    const down = run(engine, HOUR / 2, operate)
    expect(down.steamFlow).toBeCloseTo(steam, -1)
    expect(lowest).toBeGreaterThan(25)
    expect(highest).toBeLessThan(60)
    expect([...warned].filter((id) => id.startsWith("steam-generator"))).toEqual([])
    expect(Math.abs(down.steamGeneratorLevel - down.programmedLevel)).toBeLessThan(1)
  })
})

const flowMode = (engine: Engine, next: "automatic" | "manual") =>
  engine.send({ type: "setStartUpFeedMode", mode: next })

describe("start-up flow in automatic", () => {
  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10", "power-100"] as PresetId[])(
    "is how %s starts",
    (preset) => expect(createEngine(preset).snapshot().startUpFeedMode).toBe("automatic"),
  )

  it("refuses the knob", () => {
    const engine = createEngine("hot-standby")
    expect(engine.send({ type: "setStartUpFeedFlow", flow: 10 })).toEqual({
      ok: false,
      reason: "Start-up feed flow refused: the flow is in automatic",
    })
  })

  it.each(["hot-standby", "power-1"] as PresetId[])(
    "keeps %s untouched within 1 %% of its program for an hour",
    (preset) => {
      let off = 0
      const engine = createEngine(preset)
      const final = run(engine, HOUR, (now) => {
        off = Math.max(off, Math.abs(now.steamGeneratorLevel - now.programmedLevel))
      })
      expect(off).toBeLessThan(1)
      expect(final.startUpFeedFlow).toBeCloseTo(final.steamFlow, 0)
      expect(final.startUpFeedSetting).toBeCloseTo(final.startUpFeedFlow, 6)
    },
  )

  it("is taken over by a feed pump started at 1 %", () => {
    const engine = createEngine("power-1")
    run(engine, 60)
    engine.send({ type: "switchFeedPump", pump: 0, on: true })
    let off = 0
    const later = run(engine, HOUR / 2, (now) => {
      off = Math.max(off, Math.abs(now.steamGeneratorLevel - now.programmedLevel))
    })
    expect(later.startUpFeedPump).toBe(true)
    expect(later.startUpFeedFlow).toBe(0)
    expect(later.startUpFeedSetting).toBe(0)
    // More than the start-up feed pump gave: the warmer water of the deaerator makes more steam
    expect(later.feedPumpFlow).toBeCloseTo(later.steamFlow, 0)
    expect(off).toBeLessThan(1)
  })

  it("gives what the feed pumps cannot, up to 30 kg/s", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "switchStartUpFeedPump", position: "on" })
    expect(run(engine, 60).startUpFeedFlow).toBe(0)
    engine.send({ type: "switchFeedPump", pump: 0, on: false })
    expect(run(engine, 1).startUpFeedFlow).toBe(30)
  })

  it("gives what is asked less what the valve gives by hand", () => {
    const engine = createEngine("power-1")
    engine.send({ type: "switchFeedPump", pump: 0, on: true })
    mode(engine, "manual")
    engine.send({ type: "setFeedwaterValveOpening", percent: 0.1 })
    const later = run(engine, HOUR / 2)
    expect(later.startUpFeedFlow).toBeGreaterThan(0)
    expect(later.startUpFeedFlow + later.feedPumpFlow).toBeCloseTo(later.steamFlow, 0)
  })

  it("keeps the flow at a switch to manual, and starts from the present flow at one back", () => {
    const engine = createEngine("hot-standby")
    const start = run(engine, 10)
    flowMode(engine, "manual")
    expect(run(engine, 1).startUpFeedSetting).toBe(start.startUpFeedSetting)
    engine.send({ type: "setStartUpFeedFlow", flow: 12 })
    run(engine, 1)
    flowMode(engine, "automatic")
    engine.step()
    expect(engine.snapshot().startUpFeedFlow).toBeCloseTo(12, 1)
    const log = engine.snapshot().log.map(({ text }) => text)
    expect(log).toContain("Start-up feed flow manual")
    expect(log).toContain("Start-up feed flow automatic")
  })

  it("is set to nothing while the pump is off", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "switchStartUpFeedPump", position: "off" })
    expect(run(engine, 1).startUpFeedSetting).toBe(0)
  })
})

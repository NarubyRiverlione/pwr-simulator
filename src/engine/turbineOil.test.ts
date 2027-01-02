import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { PRESETS } from "./presets.ts"
import type { PresetId } from "./presets.ts"
import { lubeOilPressureLow } from "./protection/limits.ts"

const PUMPS_OFF = ["cold-shutdown"]
const lube = (on: boolean) => ({ type: "switchLubeOilPump", position: on ? "on" : "off" }) as const
const jacking = (on: boolean) => ({ type: "switchJackingOilPump", on }) as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}
const oil = (engine: Engine) => {
  const { lubeOilPump, jackingOilPump, lubeOilPressure, jackingOilPressure } = engine.snapshot()
  return { lubeOilPump, jackingOilPump, lubeOilPressure, jackingOilPressure }
}
const RUNNING = { lubeOilPump: true, jackingOilPump: true, lubeOilPressure: 1.1, jackingOilPressure: 90 }
const STOPPED = { lubeOilPump: false, jackingOilPump: false, lubeOilPressure: 0, jackingOilPressure: 0 }
// Seconds of lube oil after which the jacking oil pump may start
const OILED = 2
const actions = (engine: Engine) => engine.snapshot().log.map((entry) => entry.text)

describe("the oil of the turbine", () => {
  it.each(Object.keys(PRESETS) as PresetId[])("has the pumps of the preset %s", (preset) => {
    // On load the shaft oil pump gives the pressure, and the speed stops the jacking oil pump
    const atSpeed = { ...STOPPED, jackingOilPump: true, lubeOilPressure: 1.1 }
    const expected = preset === "power-100" ? atSpeed : RUNNING
    expect(oil(createEngine(preset))).toEqual(PUMPS_OFF.includes(preset) ? STOPPED : expected)
  })

  it("comes and goes with each pump, and logs what was switched once", () => {
    const engine = createEngine()
    for (const command of [lube(true), lube(true)]) expect(engine.send(command)).toEqual({ ok: true })
    run(engine, OILED)
    for (const command of [jacking(true), jacking(true)]) expect(engine.send(command)).toEqual({ ok: true })
    run(engine, 6)
    expect(oil(engine)).toEqual(RUNNING)
    engine.send(jacking(false))
    run(engine, 4)
    expect(oil(engine)).toEqual({ ...RUNNING, jackingOilPump: false, jackingOilPressure: 0 })
    engine.send(lube(false))
    run(engine, 11)
    expect(oil(engine)).toEqual(STOPPED)
    expect(actions(engine)).toEqual([
      "Reactor tripped at start: steam generator level low",
      "Lube oil pump switched to ON",
      "Started jacking oil pump",
      "Stopped jacking oil pump",
      "Lube oil pump switched to OFF",
    ])
  })

  it("runs up in 5 s and 3 s, with the switches on at once", () => {
    const engine = createEngine()
    engine.send(lube(true))
    expect(oil(engine)).toEqual({ ...STOPPED, lubeOilPump: true })
    run(engine, 1.5)
    expect(oil(engine).lubeOilPressure).toBeCloseTo(0.33)
    engine.send(jacking(true))
    expect(oil(engine).jackingOilPressure).toBe(0)
    run(engine, 1.5)
    expect(oil(engine).jackingOilPressure).toBeCloseTo(45)
    run(engine, 2.1)
    expect(oil(engine)).toEqual(RUNNING)
  })

  it("runs down in 10 s and 3 s, with the switches off at once", () => {
    const engine = createEngine("hot-standby")
    engine.send(lube(false))
    expect(oil(engine)).toEqual({ ...RUNNING, lubeOilPump: false })
    run(engine, 5)
    expect(oil(engine).lubeOilPressure).toBeCloseTo(0.55)
    // The jacking oil pump runs on until the bearings are below 0.3 bar
    run(engine, 2.2)
    expect(oil(engine).jackingOilPump).toBe(true)
    run(engine, 1.6)
    expect(oil(engine).jackingOilPump).toBe(false)
    expect(oil(engine).jackingOilPressure).toBeCloseTo(45, -1)
    run(engine, 2.5)
    expect(oil(engine)).toEqual(STOPPED)
  })

  it("refuses the jacking oil pump without lube oil pressure, with the reason", () => {
    const engine = createEngine()
    const reason = "Jacking oil pump start refused: lube oil pressure too low"
    expect(engine.send(jacking(true))).toEqual({ ok: false, reason })
    expect(oil(engine)).toEqual(STOPPED)
    expect(engine.snapshot().status).toContain(reason)
  })

  it("stops the jacking oil pump as the lube oil pressure goes, and it stays off", () => {
    const engine = createEngine("hot-standby")
    engine.send(lube(false))
    run(engine, 11)
    expect(oil(engine)).toEqual(STOPPED)
    // Between the loaded preset and the warnings
    expect(actions(engine).filter((text) => /^(Stopped|.* stopped:)/.test(text))).toEqual([
      "Jacking oil pump stopped: lube oil pressure too low",
      "Turning gear stopped: lube oil pressure too low",
    ])
    engine.send(lube(true))
    expect(oil(engine).jackingOilPump).toBe(false)
  })

  it("loads a preset with its own pumps", () => {
    const engine = createEngine()
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    expect(oil(engine)).toEqual(RUNNING)
    engine.send({ type: "loadPreset", preset: "cold-shutdown" })
    expect(oil(engine)).toEqual(STOPPED)
  })

  it("has the yellow zones of the lube oil pressure below 0.8 bar and the jacking oil pressure below 60 bar", () => {
    expect(createEngine().snapshot().turbineOilZones).toEqual([
      { gauge: "lubeOilPressure", level: "alarm", side: "below", at: 0.8 },
      { gauge: "jackingOilPressure", level: "alarm", side: "below", at: 60 },
    ])
  })
})

describe("the warning on the lube oil pressure", () => {
  const warned = (engine: Engine) => engine.snapshot().alarms.some(({ id }) => id === "lube-oil-low")

  it("stays dark with a stopped rotor and the pump off", () => {
    const cold = createEngine()
    cold.step()
    expect(warned(cold)).toBe(false)
    const hot = createEngine("hot-standby")
    hot.send({ type: "switchGlandSteam", open: false })
    hot.send({ type: "switchTurningGear", on: false })
    // Past the run-down of the rotor
    for (let second = 0; second < 40; second += STEP_SECONDS) hot.step()
    hot.send(lube(false))
    for (let second = 0; second < 10; second += STEP_SECONDS) hot.step()
    expect(warned(hot)).toBe(false)
  })

  it("comes on below 0.8 bar and clears at 0.9 bar, while the rotor turns", () => {
    expect(lubeOilPressureLow(0.8, 5, false)).toBe(false)
    expect(lubeOilPressureLow(0.79, 5, false)).toBe(true)
    expect(lubeOilPressureLow(0.89, 5, true)).toBe(true)
    expect(lubeOilPressureLow(0.9, 5, true)).toBe(false)
    expect(lubeOilPressureLow(0, 0, true)).toBe(false)
  })
})

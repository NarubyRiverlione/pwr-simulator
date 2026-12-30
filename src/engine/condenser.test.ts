import { describe, expect, it } from "vitest"
import { coolBelowShutOff } from "../../sim/operators.ts"
import { BYPASS_SETPOINT, bypassFlow } from "./bypass.ts"
import { COOLING_WATER_FLOW, createCondenser, SEA_TEMPERATURE } from "./condenser.ts"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { atPressure } from "./saturation.ts"
import { saturationPressure } from "./water/index.ts"

const ALL = [true, true, true, true]
const NONE = [false, false, false, false]
// This many kg/s of bypass steam at the rated pressure
const steamOf = (flow: number) => ({ flow, enthalpy: atPressure(BYPASS_SETPOINT).steamEnthalpy })
const NO_STEAM = steamOf(0)
const pumpsRunning = (count: number) => ALL.map((_, pump) => pump < count)
// mbar of water at this temperature
const vapour = (temperature: number) => saturationPressure(temperature) * 1000

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
}

describe("condenser", () => {
  it("passes the bypass rating of 760 kg/s at the rated pressure", () => {
    expect(bypassFlow(1, BYPASS_SETPOINT)).toBe(760)
  })

  it.each([
    [152, 17],
    [497, 25],
    [760, 34],
  ])("is at this pressure with all pumps on and %i kg/s of steam: %i mbar", (flow, mbar) => {
    const { condenserPressure } = createCondenser(ALL, steamOf(flow)).readout()
    expect(Math.abs(condenserPressure - mbar)).toBeLessThan(0.6)
  })

  // The table of the research, at 497 kg/s
  it.each([
    [3, 29],
    [2, 37],
    [1, 71],
  ])("rises with %i cooling water pumps to %i mbar at 30 % power", (count, mbar) => {
    const { condenserPressure } = createCondenser(pumpsRunning(count), steamOf(497)).readout()
    expect(Math.abs(condenserPressure - mbar)).toBeLessThan(1)
  })

  it("gives each pump a quarter of 51.5 m³/s", () => {
    for (const count of [0, 1, 2, 3, 4])
      expect(createCondenser(pumpsRunning(count), NO_STEAM).readout().coolingWaterFlow).toBe(
        (count * COOLING_WATER_FLOW) / 4,
      )
  })

  it("is at the vapour pressure of the sea without steam", () => {
    const { condenserPressure, condenserTemperature } = createCondenser(ALL, NO_STEAM).readout()
    expect(condenserTemperature).toBe(SEA_TEMPERATURE)
    expect(condenserPressure).toBeCloseTo(vapour(12), 9)
    expect(condenserPressure).toBeCloseTo(14, 0)
  })

  it("follows at once, and never falls below the vapour pressure of the water in the hotwell", () => {
    const condenser = createCondenser(ALL, NO_STEAM)
    condenser.step(steamOf(497))
    const warm = condenser.readout().condenserTemperature
    expect(warm).toBeGreaterThan(20)
    condenser.step(NO_STEAM, 0, warm)
    expect(condenser.readout().condenserTemperature).toBe(warm)
    condenser.step(steamOf(152), 0, warm)
    expect(condenser.readout().condenserTemperature).toBe(warm)
    condenser.step(NO_STEAM, 0, warm)
    for (let pump = 0; pump < 4; pump++) condenser.switchPump(pump, false)
    expect(condenser.readout().condenserTemperature).toBe(warm)
  })

  it("is at the sea when the hotwell water is colder", () => {
    const condenser = createCondenser(ALL, NO_STEAM)
    condenser.step(NO_STEAM, 0, 5)
    expect(condenser.readout().condenserTemperature).toBe(SEA_TEMPERATURE)
  })

  it("stays at its water without cooling water, also with steam arriving", () => {
    const condenser = createCondenser(NONE, steamOf(760))
    expect(condenser.readout().condenserTemperature).toBe(SEA_TEMPERATURE)
    condenser.step(steamOf(760))
    expect(condenser.readout().condenserPressure).toBeCloseTo(vapour(12), 9)
    expect(condenser.cooled()).toBe(false)
  })

  it("refuses a pump it does not have", () => {
    const condenser = createCondenser(ALL, NO_STEAM)
    expect(condenser.switchPump(4, false)).toBe("No cooling water pump 5")
    expect(condenser.switchPump(0.5, false)).toBe("No cooling water pump 1.5")
  })
})

describe("cooling water pumps in the engine", () => {
  it.each([
    ["cold-shutdown", false],
    ["hot-standby", true],
    ["critical", true],
    ["power-1", true],
    ["power-10", true],
    ["power-100", true],
  ] as const)("starts %s with the pumps on: %s", (preset, on) => {
    const snapshot = createEngine(preset).snapshot()
    expect(snapshot.coolingWaterPumps).toEqual([on, on, on, on])
    expect(snapshot.condenserShutOff).toBe(!on)
  })

  it("logs a change of state only", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "switchCoolingWaterPump", pump: 0, on: true })
    engine.send({ type: "switchCoolingWaterPump", pump: 0, on: false })
    engine.send({ type: "switchCoolingWaterPump", pump: 0, on: false })
    engine.send({ type: "switchCoolingWaterPump", pump: 0, on: true })
    expect(engine.snapshot().log.map((entry) => entry.text)).toEqual([
      "Stopped cooling water pump 1",
      "Started cooling water pump 1",
    ])
    expect(engine.send({ type: "switchCoolingWaterPump", pump: 7, on: true })).toEqual({
      ok: false,
      reason: "No cooling water pump 8",
    })
  })
})

const stopCooling = (engine: Engine) => {
  for (let pump = 0; pump < 4; pump++) engine.send({ type: "switchCoolingWaterPump", pump, on: false })
}
const startCooling = (engine: Engine) => engine.send({ type: "switchCoolingWaterPump", pump: 2, on: true })

describe("condenser shut-off", () => {
  const REFUSED = "Bypass opening refused: shut off, condenser not cooled"
  const BLOCK = "BYPASS SHUT OFF: CONDENSER NOT COOLED"

  it("shuts the bypass at once when the last pump stops, and lets it come back in automatic", () => {
    const engine = createEngine("power-10")
    for (let pump = 0; pump < 3; pump++) engine.send({ type: "switchCoolingWaterPump", pump, on: false })
    expect(engine.snapshot().bypassMaxOpening).toBe(100)
    stopCooling(engine)
    // Before any step
    expect(engine.snapshot()).toMatchObject({ bypassMaxOpening: 0, condenserShutOff: true })
    expect(engine.snapshot().status).toEqual([BLOCK])
    // The valve takes 5 s for its full travel
    run(engine, 5)
    expect(engine.snapshot().bypassOpening).toBe(0)
    startCooling(engine)
    run(engine, 60)
    expect(engine.snapshot().bypassOpening).toBeGreaterThan(0)
    expect(engine.snapshot().status).toEqual([])
  })

  it("leaves the opening by hand at 0 until the operator opens it", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "setBypassMode", mode: "manual" })
    stopCooling(engine)
    expect(engine.send({ type: "setBypassOpening", percent: 30 })).toEqual({ ok: false, reason: REFUSED })
    run(engine, 10)
    startCooling(engine)
    run(engine, 10)
    expect(engine.snapshot()).toMatchObject({ bypassDemand: 0, bypassOpening: 0, bypassMaxOpening: 100 })
    expect(engine.send({ type: "setBypassOpening", percent: 30 })).toEqual({ ok: true })
  })

  it("is not lifted by the low temperature override, and is named when both shut-offs apply", () => {
    const engine = createEngine("cold-shutdown")
    expect(engine.snapshot().status).toContain(BLOCK)
    engine.send({ type: "switchBypassOverride", on: true })
    expect(engine.snapshot()).toMatchObject({ bypassMaxOpening: 0, condenserShutOff: true })
    engine.send({ type: "setBypassMode", mode: "manual" })
    expect(engine.send({ type: "setBypassOpening", percent: 10 })).toEqual({ ok: false, reason: REFUSED })
    startCooling(engine)
    // Still full of air: the next cause to name
    const vacuum = "BYPASS SHUT OFF: NO VACUUM"
    expect(engine.snapshot()).toMatchObject({ bypassMaxOpening: 0, condenserShutOffCause: "vacuum" })
    expect(engine.snapshot().status).toContain(vacuum)
    expect(engine.send({ type: "setBypassOpening", percent: 10 })).toEqual({
      ok: false,
      reason: "Bypass opening refused: shut off, no vacuum",
    })
    // With a vacuum, which a cold plant has only with its glands still sealed, the override gives its quarter
    const cooled = coolBelowShutOff()
    cooled.send({ type: "switchBypassOverride", on: true })
    expect(cooled.snapshot()).toMatchObject({ bypassMaxOpening: 25, condenserShutOff: false })
    cooled.send({ type: "switchBypassOverride", on: false })
    expect(cooled.snapshot().status).toContain("BYPASS SHUT OFF: COOLANT COLD")
  })

  it("warns of a high pressure only while the low temperature shut-off leaves the bypass free", () => {
    const engine = createEngine("cold-shutdown")
    const warned = () =>
      engine.snapshot().alarms.find(({ id }) => id === "condenser-pressure-high")?.state ?? "off"
    run(engine, 1)
    expect(warned()).toBe("off")
    engine.send({ type: "switchBypassOverride", on: true })
    run(engine, 1)
    expect(warned()).toBe("new")
    engine.send({ type: "switchBypassOverride", on: false })
    run(engine, 1)
    expect(warned()).toBe("cleared")
  })

  it("keeps the two bypass alarms off", () => {
    const engine = createEngine("power-10")
    stopCooling(engine)
    run(engine, 600)
    const logged = engine.snapshot().log.map((entry) => entry.text)
    expect(logged).toContain("Alarm: Steam relief valve open")
    expect(logged.filter((text) => text.startsWith("Alarm: Bypass"))).toEqual([])
  }, 30_000)
})

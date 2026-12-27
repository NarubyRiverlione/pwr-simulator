import { describe, expect, it } from "vitest"
import { bypassFlow } from "./bypass.ts"
import { createDeaerator, deaeratorTarget, DEAERATOR_VALVE_FLOW, DEAERATOR_VOLUME } from "./deaerator.ts"
import { createEngine } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
import { feedwaterTemperature, tabledFeedwaterEnthalpy } from "./feedwater.ts"
import { PRESET_NAMES } from "./presets.ts"
import type { PresetId } from "./presets.ts"
import type { AlarmId } from "./protection/alarms.ts"
import { atPressure } from "./saturation.ts"

const FULL = DEAERATOR_VOLUME * 1000
const at = (percent: number) => (percent / 100) * FULL
const PLENTY = 10_000

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

const warnings = ({ alarms }: Snapshot) =>
  alarms.filter(({ id }) => id.startsWith("deaerator")).map(({ id }) => id)

const valve = (engine: Engine, position: "auto" | "open" | "shut") =>
  engine.send({ type: "switchDeaeratorValve", position })

describe("deaerator", () => {
  it("is a tank of 500 m³ that starts at 50 %", () => {
    expect(createDeaerator(20).readout()).toEqual({
      deaeratorLevel: 50,
      deaeratorWater: 250_000,
      deaeratorFlow: 0,
      deaeratorSwitch: "auto",
      deaeratorTemperature: 20,
      deaeratorPressure: 1.013,
      deaeratorHeating: false,
    })
  })

  it.each([
    // Percent of level and kg/s drawn, against the kg/s the valve lets in
    [50, 0, 0],
    [50, 500, 500],
    [45, 0, DEAERATOR_VALVE_FLOW / 2],
    [40, 0, DEAERATOR_VALVE_FLOW],
    [55, 1908, 1908 - DEAERATOR_VALVE_FLOW / 2],
    [70, 500, 0],
  ])("lets in, in automatic at %f %% with %f kg/s drawn, %f kg/s", (level, drawn, flow) => {
    expect(createDeaerator(20, { mass: at(level) }).admits(drawn, PLENTY, 0.1)).toBeCloseTo(flow, 6)
  })

  it("lets the whole flow in on OPEN and nothing on SHUT, but never more than there is to be had", () => {
    const deaerator = createDeaerator(20)
    deaerator.switchValve("open")
    expect(deaerator.position()).toBe("open")
    expect(deaerator.admits(0, PLENTY, 0.1)).toBe(DEAERATOR_VALVE_FLOW)
    expect(deaerator.admits(0, 120, 0.1)).toBe(120)
    deaerator.switchValve("shut")
    expect(deaerator.admits(500, PLENTY, 0.1)).toBe(0)
    expect(deaerator.available(PLENTY, 0.1)).toBe(2_500_000)
  })

  it("takes no more than is drawn once full, also on OPEN", () => {
    const deaerator = createDeaerator(20, { mass: FULL })
    deaerator.switchValve("open")
    expect(deaerator.admits(0, PLENTY, 0.1)).toBe(0)
    expect(deaerator.admits(100, PLENTY, 0.1)).toBeCloseTo(100, 6)
  })

  it("gives the feedwater nothing once empty, but what comes in", () => {
    const empty = createDeaerator(20, { mass: 0 })
    expect(empty.available(0, 0.1)).toBe(0)
    expect(empty.available(5000, 0.1)).toBe(DEAERATOR_VALVE_FLOW)
    empty.step(0, 30, 0, 0.1)
    expect(empty.readout().deaeratorLevel).toBe(0)
    expect(empty.temperature()).toBe(20)
  })

  it("mixes its temperature from what comes in, and holds the heat of its water", () => {
    const deaerator = createDeaerator(40, { mass: 1000 })
    deaerator.step(1000, 20, 500, 1)
    expect(deaerator.temperature()).toBe(30)
    expect(deaerator.readout()).toMatchObject({ deaeratorWater: 1500, deaeratorFlow: 1000 })
    expect(deaerator.heat()).toBeCloseTo((1500 * 4.19 * 30) / 1000, 9)
  })
})

describe("deaerator in the engine", () => {
  it.each(Object.keys(PRESET_NAMES) as PresetId[])(
    "starts %s at 50 %% with what goes out coming in, and no warning",
    (preset) => {
      const engine = createEngine(preset)
      expect(engine.snapshot().deaeratorLevel).toBe(50)
      const snapshot = run(engine, 1)
      const { deaeratorFlow, feedPumpFlow, deaeratorLevel } = snapshot
      expect(deaeratorFlow).toBeCloseTo(feedPumpFlow, 6)
      expect(deaeratorLevel).toBeCloseTo(50, 6)
      expect(warnings(snapshot)).toEqual([])
    },
  )

  // At full load the hotwell runs low after five minutes, as the bypass cannot take all the steam
  it.each([
    ["power-1", 600],
    ["power-10", 600],
    ["power-100", 300],
  ] as const)("is held around 50 %% in automatic at %s for %i s", (preset, seconds) => {
    const engine = createEngine(preset)
    for (let second = 0; second < seconds; second += 10)
      expect(Math.abs(run(engine, 10).deaeratorLevel - 50)).toBeLessThan(1)
  })

  it("is filled again to 50 % after the valve was shut", () => {
    const engine = createEngine("power-10")
    valve(engine, "shut")
    expect(run(engine, 600).deaeratorLevel).toBeLessThan(35)
    valve(engine, "auto")
    expect(run(engine, 300).deaeratorLevel).toBeCloseTo(50, 1)
  })

  it("logs a change of the switch only", () => {
    const engine = createEngine("power-10")
    for (const position of ["auto", "open", "open", "shut"] as const)
      expect(valve(engine, position)).toEqual({ ok: true })
    expect(engine.snapshot().log.map(({ text }) => text)).toEqual([
      "Deaerator valve switched to OPEN",
      "Deaerator valve switched to SHUT",
    ])
  })

  it.each([
    ["shut", "deaerator-low", 29, 30, "Deaerator level low"],
    ["open", "deaerator-high", 70, 71, "Deaerator level high"],
  ] as const)(
    "warns with the valve %s, logs it and drops the playback speed",
    (position, id: AlarmId, from, to, name) => {
      const engine = createEngine("power-10")
      valve(engine, position)
      engine.send({ type: "setSpeed", speed: 60 })
      let snapshot = engine.snapshot()
      while (!warnings(snapshot).includes(id) && snapshot.plantTime < 1200 && snapshot.end === null)
        snapshot = run(engine, 1)
      expect(warnings(snapshot)).toEqual([id])
      expect(snapshot.deaeratorLevel).toBeGreaterThan(from)
      expect(snapshot.deaeratorLevel).toBeLessThan(to)
      expect(snapshot.speed).toBe(1)
      expect(snapshot.log.map(({ text }) => text)).toContain(`Alarm: ${name}`)
    },
  )

  it("counts the feedwater heating from its own water", () => {
    const engine = createEngine("power-10")
    // Cold makeup into the hotwell reaches the deaerator only slowly
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "open" })
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "open" })
    valve(engine, "shut")
    const before = run(engine, 1)
    const later = run(engine, 120)
    expect(later.feedwaterHeating).toBeCloseTo(before.feedwaterHeating, 0)
  })
})

describe("deaerator heating", () => {
  // MJ that warm a half-full tank by 1 K
  const PER_KELVIN = (250_000 * 4.19) / 1000

  it.each([
    [0, 105],
    [0.1, 105],
    [0.17, 105],
    [0.3, 122],
    [1, 165],
  ])("holds at load %f about %i °C", (load, temperature) => {
    expect(Math.abs(deaeratorTarget(load) - temperature)).toBeLessThan(0.5)
  })

  it("warms a half-full tank from 12 °C with 100 MW in about 16 minutes, and holds 105 °C", () => {
    const deaerator = createDeaerator(12, { heating: true })
    let seconds = 0
    let most = 0
    while (deaerator.temperature() < 105 - 1e-9) {
      most = Math.max(most, deaerator.step(0, 12, 0, 1))
      seconds += 1
    }
    expect(most).toBeCloseTo(100, 9)
    expect(seconds / 60).toBeCloseTo(16.25, 2)
    expect(deaerator.step(0, 12, 0, 1)).toBeCloseTo(0, 9)
    expect(deaerator.temperature()).toBeCloseTo(105, 9)
  })

  it("gives no more than 100 MW at low load, also with much cold condensate coming in", () => {
    const deaerator = createDeaerator(105, { heating: true })
    expect(deaerator.step(1000, 12, 1000, 1, 0.1)).toBe(100)
    expect(deaerator.temperature()).toBeLessThan(105)
  })

  it("above the low load gives what the condensate takes, and 100 MW on top for the tank", () => {
    const deaerator = createDeaerator(105, { heating: true })
    const target = deaeratorTarget(1)
    expect(deaerator.step(1000, 40, 1000, 1, 1)).toBeCloseTo((1000 * 4.19 * (target - 40)) / 1000 + 100, 6)
  })

  it("never cools a tank warmer than the load asks, and does nothing while off or empty", () => {
    const warm = createDeaerator(165, { heating: true })
    expect(warm.step(0, 12, 0, 1, 0)).toBe(0)
    expect(warm.temperature()).toBe(165)
    const off = createDeaerator(20)
    expect(off.step(0, 12, 0, 1, 1)).toBe(0)
    expect(off.temperature()).toBe(20)
    expect(createDeaerator(20, { mass: 0, heating: true }).step(0, 12, 0, 1, 1)).toBe(0)
    off.switchHeating(true)
    expect(off.heatingOn()).toBe(true)
    expect(off.step(0, 12, 0, 1)).toBe(100)
    expect(off.temperature()).toBeCloseTo(20 + 100 / PER_KELVIN, 9)
  })

  it.each([
    [105, 1.21],
    [165, 7.0],
    [99, 1.013],
    [12, 1.013],
  ])("has at %i °C a pressure of %f bar", (temperature, pressure) => {
    expect(createDeaerator(temperature).readout().deaeratorPressure).toBeCloseTo(pressure, 1)
  })
})

describe("deaerator heating in the engine", () => {
  it.each([
    ["cold-shutdown", false, null],
    ["hot-standby", true, 105],
    ["critical", true, 105],
    ["power-1", true, 105],
    ["power-10", true, 105],
    ["power-100", true, 165],
  ] as const)("starts %s with the heating %s", (preset, on, temperature) => {
    const snapshot = createEngine(preset).snapshot()
    expect(snapshot.deaeratorHeating).toBe(on)
    expect(snapshot.deaeratorTemperature).toBeCloseTo(temperature ?? snapshot.condenserTemperature, 0)
  })

  it.each(["hot-standby", "critical", "power-1", "power-10"] as const)("starts %s at rest", (preset) => {
    const engine = createEngine(preset)
    const start = engine.snapshot()
    const later = run(engine, 60)
    expect(later.deaeratorTemperature).toBeCloseTo(start.deaeratorTemperature, 3)
    expect(later.feedwaterTemperature).toBeCloseTo(start.feedwaterTemperature, 1)
    expect(later.feedwaterHeating).toBeCloseTo(start.feedwaterHeating, 1)
  })

  it("feeds at 1 % power with water of 105 °C, where the curve gives under 70 °C", () => {
    const snapshot = run(createEngine("power-1"), 600)
    expect(snapshot.feedwaterTemperature).toBeCloseTo(105, 3)
    expect(feedwaterTemperature(snapshot.steamFlow)).toBeLessThan(70)
  })

  it("takes the bypass limit from the warmer feedwater at low flow", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "setBypassSetpoint", bar: 9 })
    engine.send({ type: "switchBypassOverride", on: true })
    const { bypassLimit, steamPressure } = engine.snapshot()
    // A quarter is not yet asked: the valve may open fully, 760 kg/s by the pressure
    const flow = bypassFlow(1, steamPressure)
    const fed = Math.max(feedwaterTemperature(flow), 105)
    const takes = flow * (atPressure(steamPressure).steamEnthalpy - tabledFeedwaterEnthalpy(fed))
    expect(bypassLimit).toBeCloseTo(takes / 1000 / 34.11, 6)
  })

  it("counts both heaters in the feedwater heating, logs the switch and closes the balance", () => {
    const engine = createEngine("cold-shutdown")
    for (const on of [true, true, false, true])
      expect(engine.send({ type: "switchDeaeratorHeating", on })).toEqual({ ok: true })
    const start = engine.snapshot()
    const later = run(engine, 600)
    expect(later.feedwaterHeating).toBeCloseTo(100, 6)
    expect(later.secondaryEnergy.feedwaterHeating).toBeCloseTo(60_000, 3)
    expect(later.secondaryEnergy.stored).toBeCloseTo(60_000, -1)
    expect(start.log.map(({ text }) => text)).toEqual([
      "Deaerator heating switched on",
      "Deaerator heating switched off",
      "Deaerator heating switched on",
    ])
  })
})

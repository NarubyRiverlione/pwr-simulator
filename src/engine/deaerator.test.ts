import { describe, expect, it } from "vitest"
import { bypassFlow } from "./bypass.ts"
import {
  createDeaerator,
  DEAERATOR_VALVE_FLOW,
  DEAERATOR_VOLUME,
  extractionTemperature,
  NO_DRAINS,
} from "./deaerator.ts"
import { createEngine } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
import { FULL_LOAD_TURBINE_STEAM, tabledFeedwaterEnthalpy } from "./feedwater.ts"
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
      deaeratorHeatingSource: "none",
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
      const { deaeratorFlow, feedPumpFlow, deaeratorLevel, turbineStreams, reheaterFlow } = snapshot
      // With the turbine on load its drains and the steam of the tank come in beside the condensate
      const { highPressureHeater, deaerator, separatorDrain } = turbineStreams
      const drains = highPressureHeater + deaerator + separatorDrain + reheaterFlow
      expect(deaeratorFlow + drains).toBeCloseTo(feedPumpFlow, 6)
      expect(deaeratorLevel).toBeCloseTo(50, 6)
      expect(warnings(snapshot)).toEqual([])
    },
  )

  // Five minutes at full load, ten on the bypass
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

  // kg/s of turbine steam at this part of its full load
  const flow = (part: number) => part * FULL_LOAD_TURBINE_STEAM

  it.each([
    [0.3, 122],
    [0.6, 145],
    [1, 165],
  ])("has from the turbine at load %f about %i °C", (part, temperature) => {
    expect(Math.abs(extractionTemperature(flow(part)) - temperature)).toBeLessThan(0.5)
  })

  it.each([
    [0, true, "outside"],
    [0.17, true, "outside"],
    [0.18, true, "extraction"],
    [0.1, false, "none"],
    [0.16, false, "extraction"],
  ])("is heated at load %f with the switch %s from: %s", (part, heating, source) => {
    const deaerator = createDeaerator(105, { heating })
    deaerator.step(0, 30, 0, 0.1, NO_DRAINS, flow(part))
    expect(deaerator.readout().deaeratorHeatingSource).toBe(source)
  })

  // kg/s of exhaust steam of 2535 kJ/kg into a tank with 100 kg/s of condensate at 100 °C coming in
  const demand = (deaerator: ReturnType<typeof createDeaerator>, part: number) =>
    deaerator.steamDemand(flow(part), 2535, 100, 100, NO_DRAINS)

  it("asks no turbine steam below its pressure, and more as the turbine takes over", () => {
    const deaerator = createDeaerator(105, { heating: true })
    expect(demand(deaerator, 0.17)).toBe(0)
    const handing = demand(deaerator, 0.18)
    expect(handing).toBeGreaterThan(0)
    expect(demand(deaerator, 0.3)).toBeGreaterThan(handing)
    // A tank far above its temperature asks none
    expect(demand(createDeaerator(160, { heating: true }), 0.2)).toBe(0)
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

  it("gives 100 MW on top of what the condensate takes, up to 105 °C", () => {
    const deaerator = createDeaerator(105, { heating: true })
    expect(deaerator.step(1000, 12, 1000, 1)).toBeCloseTo((1000 * 4.19 * 0.093 * 1000) / 1000, 0)
    const cold = createDeaerator(20, { heating: true })
    expect(cold.step(100, 12, 100, 1)).toBeCloseTo((100 * 4.19 * 93) / 1000 + 100, 6)
  })

  it("never cools a warmer tank, and does nothing while off or empty", () => {
    const warm = createDeaerator(165, { heating: true })
    expect(warm.step(0, 12, 0, 1)).toBe(0)
    expect(warm.temperature()).toBe(165)
    const off = createDeaerator(20)
    expect(off.step(0, 12, 0, 1)).toBe(0)
    expect(off.temperature()).toBe(20)
    expect(createDeaerator(20, { mass: 0, heating: true }).step(0, 12, 0, 1)).toBe(0)
    off.switchHeating(true)
    expect(off.heatingOn()).toBe(true)
    expect(off.step(0, 12, 0, 1)).toBe(100)
    expect(off.temperature()).toBeCloseTo(20 + 100 / PER_KELVIN, 9)
  })

  it("takes in drains with their heat", () => {
    const deaerator = createDeaerator(40, { mass: 1000 })
    deaerator.step(0, 12, 0, 1, { flow: 1000, power: 1000 * 4.19 * 100 })
    expect(deaerator.temperature()).toBeCloseTo(70, 9)
    expect(deaerator.readout().deaeratorWater).toBe(2000)
  })

  it("lets in less with drains coming, and passes on what a full tank cannot take", () => {
    expect(createDeaerator(20).admits(500, PLENTY, 0.1, 200)).toBeCloseTo(300, 6)
    const full = createDeaerator(20, { mass: FULL })
    expect(full.admits(100, PLENTY, 0.1, 200)).toBe(0)
    expect(full.overflow(0, 200, 100, 0.1)).toBeCloseTo(100, 6)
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
    // At full load the turbine steam takes over, at the temperature of its 7 bar
    ["power-100", true, 165],
  ] as const)("starts %s with the heating %s", (preset, on, temperature) => {
    const snapshot = createEngine(preset).snapshot()
    expect(snapshot.deaeratorHeating).toBe(on)
    expect(snapshot.deaeratorTemperature).toBeCloseTo(temperature ?? snapshot.condenserTemperature, 0)
  })

  it.each(["hot-standby", "critical", "power-1", "power-10", "power-100"] as const)(
    "starts %s at rest",
    (preset) => {
      const engine = createEngine(preset)
      const start = engine.snapshot()
      const later = run(engine, 60)
      expect(later.deaeratorTemperature).toBeCloseTo(start.deaeratorTemperature, 3)
      expect(later.feedwaterTemperature).toBeCloseTo(start.feedwaterTemperature, 1)
      expect(later.feedwaterHeating).toBeCloseTo(start.feedwaterHeating, 1)
    },
  )

  it.each(["power-1", "power-10"] as const)(
    "feeds at %s on the bypass with water of the deaerator",
    (preset) => {
      const snapshot = run(createEngine(preset), 600)
      expect(snapshot.feedwaterTemperature).toBeCloseTo(105, 3)
      expect(snapshot.lowPressureHeaterTemperature).toBeCloseTo(snapshot.condenserTemperature, 0)
    },
  )

  it("takes the bypass limit from the warmer feedwater at low flow", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "setBypassSetpoint", bar: 9 })
    engine.send({ type: "switchBypassOverride", on: true })
    const { bypassLimit, steamPressure } = engine.snapshot()
    // A quarter is not yet asked: the valve may open fully, 760 kg/s by the pressure
    const flow = bypassFlow(1, steamPressure)
    const fed = 105
    const takes = flow * (atPressure(steamPressure).steamEnthalpy - tabledFeedwaterEnthalpy(fed))
    expect(bypassLimit).toBeCloseTo(takes / 1000 / 34.11, 6)
  })

  it("counts the heating from outside, logs the switch and closes the balance", () => {
    const engine = createEngine("cold-shutdown")
    for (const on of [true, true, false, true])
      expect(engine.send({ type: "switchDeaeratorHeating", on })).toEqual({ ok: true })
    const start = engine.snapshot()
    const later = run(engine, 600)
    expect(later.feedwaterHeating).toBeCloseTo(100, 6)
    expect(later.secondaryEnergy.feedwaterHeating).toBeCloseTo(60_000, 3)
    expect(later.secondaryEnergy.stored).toBeCloseTo(60_000, -1)
    expect(start.log.map(({ text }) => text)).toEqual([
      "Reactor tripped at start: steam generator level low",
      "Deaerator heating switched on",
      "Deaerator heating switched off",
      "Deaerator heating switched on",
    ])
  })
})

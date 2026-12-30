import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Command, Engine } from "./engine.ts"
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { createGenerator } from "./generator.ts"
import { PRESETS } from "./presets.ts"
import type { PresetId } from "./presets.ts"
import { createRotor, rotorLossesAt } from "./rotor.ts"
import { createSpeedControl } from "./speedControl.ts"

const close = { type: "closeBreaker" } as const
const open = { type: "openBreaker" } as const
const hold = { type: "holdLoad" } as const
const setpoint = (percent: number, held = false) => ({ type: "setLoadSetpoint", percent, held }) as const
const rate = (value: 1 | 3 | 5) => ({ type: "setLoadRate", rate: value }) as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}

const send = (engine: Engine, ...commands: Command[]) => {
  for (const command of commands) expect(engine.send(command)).toEqual({ ok: true })
}

const refused = (reason: string) => ({ ok: false, reason })

// The 10 % preset run up to 3000 rpm, once for all the tests
function atSpeed(): Engine {
  const engine = createEngine("power-10")
  send(engine, { type: "resetTurbine" }, { type: "setTurbineSpeed", speed: 3000 })
  run(engine, 660)
  return engine
}

function onGrid(...commands: Command[]): Engine {
  const engine = atSpeed()
  send(engine, close, ...commands)
  run(engine, 1)
  return engine
}

const texts = (engine: Engine) => engine.snapshot().log.map(({ text }) => text)

const OFF_THE_GRID = {
  breakerClosed: false,
  loadSetpoint: 5,
  loadRate: 1,
  electricalOutput: 0,
} as const

describe("the breaker", () => {
  it.each(Object.keys(PRESETS) as PresetId[])("is open in the preset %s, with 5 % at 1 %%/min", (preset) => {
    expect(createEngine(preset).snapshot()).toMatchObject(OFF_THE_GRID)
  })

  it("is refused with the turbine tripped, and off 3000 rpm", () => {
    const engine = createEngine("power-10")
    expect(engine.send(close)).toEqual(refused("Breaker close refused: turbine tripped"))
    send(engine, { type: "resetTurbine" })
    expect(engine.send(close)).toEqual(refused("Breaker close refused: turbine not at 3000 rpm"))
    expect(engine.snapshot().status).toContain("Breaker close refused: turbine not at 3000 rpm")
    expect(engine.snapshot().breakerClosed).toBe(false)
  })

  it("closes within 5 rpm of 3000 and takes the rotor to 3000 rpm at once", () => {
    const engine = atSpeed()
    send(engine, { type: "setTurbineSpeed", speed: "overspeed" })
    run(engine, 0.9)
    const before = engine.snapshot()
    expect(before.rotorSpeed).toBeGreaterThan(3002)
    send(engine, close, close)
    expect(engine.snapshot()).toMatchObject({
      breakerClosed: true,
      rotorSpeed: 3000,
      turbineSpeedSetting: null,
    })
    expect(texts(engine).filter((text) => text === "Generator breaker closed")).toHaveLength(1)
  })

  it("holds the rotor at 3000 rpm and refuses the speeds and the overspeed test", () => {
    const engine = onGrid()
    for (const speed of [500, 1500, 3000] as const)
      expect(engine.send({ type: "setTurbineSpeed", speed })).toEqual(
        refused("Turbine speed refused: generator on the grid"),
      )
    expect(engine.send({ type: "setTurbineSpeed", speed: "overspeed" })).toEqual(
      refused("Overspeed test refused: generator on the grid"),
    )
    run(engine, 60)
    expect(engine.snapshot().rotorSpeed).toBe(3000)
  })

  it("opens at 10 % turbine load, and the speed control takes over at 3000 rpm", () => {
    const engine = onGrid(rate(5), setpoint(10))
    run(engine, 90)
    expect(engine.snapshot().turbineLoad).toBeCloseTo(10, 6)
    send(engine, open)
    expect(engine.snapshot()).toMatchObject({ ...OFF_THE_GRID, turbineSpeedSetting: 3000 })
    expect(texts(engine)).toContain("Generator breaker opened")
    send(engine, open)
    run(engine, 120)
    expect(engine.snapshot().rotorSpeed).toBeCloseTo(3000, 0)
    expect(engine.snapshot().turbineSteamFlow).toBeCloseTo(21.5, 0)
  })

  it("is refused above 10 % turbine load, with unload first", () => {
    const engine = onGrid(rate(5), setpoint(11))
    run(engine, 90)
    expect(engine.send(open)).toEqual(refused("Breaker open refused: unload first"))
    expect(engine.snapshot()).toMatchObject({ breakerClosed: true, loadSetpoint: 11, loadRate: 5 })
  })

  it.each([
    ["by hand", { type: "tripTurbine" }],
    ["by a scram", { type: "scram" }],
    ["by shut isolation valves", { type: "switchIsolationValves", open: false }],
  ] as const)("opens at the moment of a turbine trip %s", (_by, command) => {
    const engine = onGrid(rate(3), setpoint(30))
    run(engine, 60)
    send(engine, command)
    expect(engine.snapshot()).toMatchObject({
      ...OFF_THE_GRID,
      turbineTripped: true,
      turbineSteamFlow: 0,
      turbineLoad: 0,
    })
    expect(texts(engine)).toContain("Generator breaker opened by the turbine trip")
    run(engine, 60)
    expect(engine.snapshot().rotorSpeed).toBeLessThan(2950)
  })
})

describe("the turbine load", () => {
  it("goes to 5 % at once, and then to the setpoint at the chosen rate, up and down", () => {
    const engine = onGrid()
    expect(engine.snapshot().turbineLoad).toBeCloseTo(5, 6)
    send(engine, setpoint(20))
    run(engine, 60)
    expect(engine.snapshot().turbineLoad).toBeCloseTo(6, 1)
    send(engine, rate(3))
    run(engine, 60)
    expect(engine.snapshot().turbineLoad).toBeCloseTo(9, 1)
    send(engine, setpoint(5), rate(5))
    run(engine, 30)
    expect(engine.snapshot().turbineLoad).toBeCloseTo(6.5, 1)
  })

  it("is the steam flow in percent of 1908 kg/s, whatever the steam pressure", () => {
    const engine = onGrid(rate(5), setpoint(20))
    run(engine, 240)
    const before = engine.snapshot()
    expect(before.turbineSteamFlow).toBeCloseTo(0.2 * FULL_LOAD_STEAM, 6)
    run(engine, 300)
    const now = engine.snapshot()
    expect(before.steamPressure - now.steamPressure).toBeGreaterThan(0.1)
    expect(now.turbineSteamFlow).toBeCloseTo(0.2 * FULL_LOAD_STEAM, 6)
    expect(now.turbineValveOpening).toBeGreaterThan(before.turbineValveOpening)
  })

  it("takes setpoints from 5 to 60 % in whole steps, and the rates 1, 3 and 5", () => {
    const engine = createEngine("power-10")
    for (const percent of [4, 61, Number.NaN])
      expect(engine.send(setpoint(percent))).toEqual(refused("Load setpoint refused: not from 5 to 60 %"))
    expect(engine.send(rate(2 as 1))).toEqual(refused("No load rate 2 %/min"))
    send(engine, setpoint(59.6), rate(3), rate(3))
    expect(engine.snapshot()).toMatchObject({ loadSetpoint: 60, loadRate: 3 })
    expect(texts(engine)).toContain("Turbine load setpoint 60 %")
    expect(texts(engine).filter((text) => text === "Turbine load rate 3 %/min")).toHaveLength(1)
  })

  it("logs a held turn of the knob once, when it is released", () => {
    const engine = createEngine("power-10")
    send(engine, setpoint(20, true), setpoint(30, true))
    expect(texts(engine).some((text) => text.startsWith("Turbine load setpoint"))).toBe(false)
    send(engine, { type: "releaseLoadKnob" })
    expect(texts(engine).slice(-1)[0]).toBe("Turbine load setpoint 30 %")
  })

  it("is held by HOLD LOAD at what it is, and HOLD LOAD does nothing with the breaker open", () => {
    const engine = createEngine("power-10")
    send(engine, hold)
    expect(engine.snapshot().loadSetpoint).toBe(5)
    const loading = onGrid(rate(5), setpoint(40))
    run(loading, 100)
    send(loading, hold)
    expect(loading.snapshot().loadSetpoint).toBe(13)
    expect(texts(loading).slice(-1)[0]).toBe("Turbine load held at 13 %")
    run(loading, 120)
    expect(loading.snapshot().turbineLoad).toBeCloseTo(13, 6)
  })

  it("stays short where the steam pressure cannot give it, and HOLD LOAD takes what there is", () => {
    const rotor = createRotor(3000)
    const control = createSpeedControl(rotor.speed)
    const generator = createGenerator(control, rotor)
    control.reset()
    generator.close()
    generator.setRate(5)
    generator.setSetpoint(60)
    const loads = (seconds: number, pressure: number) => {
      const inlet = { pressure, condenserPressure: 40, isolation: 1 }
      for (let step = 0; step < seconds / STEP_SECONDS; step++)
        control.step(STEP_SECONDS, inlet, generator.step(STEP_SECONDS))
      return generator.readout(control.power())
    }

    // 20 bar passes 20/70 of the flow of full load through the open valve
    expect(loads(720, 20).turbineLoad).toBeCloseTo((20 / 70) * 100, 6)
    expect(control.readout().turbineValveOpening).toBe(100)
    generator.hold()
    expect(generator.readout(0).loadSetpoint).toBe(29)
    // The pressure back, the load does not jump to what was asked before
    expect(loads(60, 70).turbineLoad).toBeCloseTo(29, 6)
  })
})

describe("the electrical output", () => {
  // The research has about 64 and 878 MWe, with less back pressure in the condenser than the plant has here
  it.each([
    [5, 61],
    [60, 866],
  ])("at %i %% turbine load is the shaft power less the losses, %i MWe", (load, measured) => {
    const engine = onGrid(setpoint(load), { type: "switchCondensatePump", pump: 1, on: true })
    send(engine, { type: "selectRods", selection: "sequence" })
    // The rods keep the coolant about on the reference temperature, with the startup scrams blocked
    for (let second = 0; second < 4200; second++) {
      const now = engine.snapshot()
      for (const scram of now.blockableScrams)
        if (scram !== "source-range" && !now.blockedScrams.includes(scram))
          engine.send({ type: "blockScram", scram, on: true })
      const off = now.coolantAverage - (291.7 + 0.173 * now.turbineLoad)
      if (Math.abs(off) <= 1) engine.send({ type: "releaseRods" })
      else engine.send({ type: "moveRods", direction: off < 0 ? "out" : "in" })
      run(engine, 1)
    }
    const now = engine.snapshot()
    expect(now).toMatchObject({ scram: null, breakerClosed: true })
    expect(now.turbineLoad).toBeCloseTo(load, 1)
    expect(now.electricalOutput).toBeCloseTo(measured, -1)
  })

  it("has generator losses of its own in the energy of the rotor", () => {
    const engine = onGrid()
    const start = engine.snapshot()
    run(engine, 100)
    const now = engine.snapshot()
    const work = now.secondaryEnergy.turbine - start.secondaryEnergy.turbine
    const losses = now.rotorEnergy.losses - start.rotorEnergy.losses
    const electrical = now.generatorEnergy.electrical - start.generatorEnergy.electrical
    const generator = now.generatorEnergy.losses - start.generatorEnergy.losses
    expect(losses).toBeCloseTo(rotorLossesAt(3000) * 100, 6)
    expect(electrical).toBeCloseTo((work - losses) * 0.988, 6)
    expect(generator).toBeCloseTo((work - losses) * 0.012, 6)
    expect(now.electricalOutput).toBeCloseTo(electrical / 100, 1)
  })
})

describe("the room on the bypass", () => {
  it("is what the bypass can take now: less the heat that the turbine takes", () => {
    const engine = onGrid()
    run(engine, 60)
    const now = engine.snapshot()
    expect(now.turbineHeat).toBeGreaterThan(5)
    expect(now.bypassRoom).toBeCloseTo(now.bypassLimit - (now.steamGeneratorHeat - now.turbineHeat), 9)
    send(engine, rate(5), setpoint(20))
    run(engine, 120)
    const rising = engine.snapshot()
    expect(rising.turbineHeat).toBeGreaterThan(rising.steamGeneratorHeat)
    expect(rising.bypassRoom).toBeCloseTo(rising.bypassLimit, 9)
    expect(now.bypassHeatZones[0]?.at).toBeCloseTo(now.turbineHeat + 0.8 * now.bypassLimit, 9)
  })
})

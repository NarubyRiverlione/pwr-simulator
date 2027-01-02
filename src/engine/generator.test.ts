import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Command, Engine } from "./engine.ts"
import { FULL_LOAD_TURBINE_STEAM } from "./feedwater.ts"
import { createGenerator } from "./generator.ts"
import { PRESETS } from "./presets.ts"
import type { PresetId } from "./presets.ts"
import { createRotor, rotorLossesAt } from "./rotor.ts"
import { createSpeedControl } from "./speedControl.ts"

const close = { type: "closeBreaker" } as const
const trim = (by: -1 | 1) => ({ type: "trimSpeed", by }) as const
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

// Trims to this many rpm above 3000 and gives the rotor time to get there
function trimmed(engine: Engine, rpm: number): Engine {
  const by = rpm < 0 ? -1 : 1
  for (let press = 0; press < Math.abs(rpm); press++) send(engine, trim(by))
  run(engine, 30)
  return engine
}

// Until the check relay has closed, at most one turn of the synchroscope at 1 rpm
function untilClosed(engine: Engine) {
  for (let step = 0; step < 61 / STEP_SECONDS && !engine.snapshot().breakerClosed; step++) engine.step()
  expect(engine.snapshot().breakerClosed).toBe(true)
}

function onGrid(...commands: Command[]): Engine {
  const engine = trimmed(atSpeed(), 2)
  send(engine, close)
  untilClosed(engine)
  send(engine, ...commands)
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
  it.each((Object.keys(PRESETS) as PresetId[]).filter((id) => id !== "power-100"))(
    "is open in the preset %s, with 5 % at 1 %%/min",
    (preset) => {
      expect(createEngine(preset).snapshot()).toMatchObject(OFF_THE_GRID)
    },
  )

  it("is closed in the preset power-100, with 100 % at 1 %/min", () => {
    const closed = { breakerClosed: true, loadSetpoint: 100, loadRate: 1, slip: 0 }
    expect(createEngine("power-100").snapshot()).toMatchObject(closed)
  })

  it("is refused with the turbine tripped, and off 3001 to 3003 rpm", () => {
    const engine = createEngine("power-10")
    expect(engine.send(close)).toEqual(refused("Breaker close refused: turbine tripped"))
    expect(engine.snapshot().synchronisingRefusal).toBe("Breaker close refused: turbine tripped")
    send(engine, { type: "resetTurbine" })
    expect(engine.snapshot().synchronisingRefusal).toBeNull()
    const reason = "Breaker close refused: turbine not at 3001 to 3003 rpm"
    expect(engine.send(close)).toEqual(refused(reason))
    expect(engine.snapshot().status).toContain(reason)
    expect(engine.snapshot()).toMatchObject({ breakerClosed: false, closeWaiting: false })
    for (const rpm of [0, 4, -1]) expect(trimmed(atSpeed(), rpm).send(close)).toEqual(refused(reason))
  })

  it.each([1, 3])("is accepted with the speed trimmed by %i rpm, an edge of the band", (rpm) => {
    const engine = trimmed(atSpeed(), rpm)
    send(engine, close)
    untilClosed(engine)
  })

  it.each([1, 2, 3])(
    "waits for 12 o'clock at %i rpm of slip, and then takes the rotor to 3000 rpm",
    (rpm) => {
      const engine = trimmed(atSpeed(), rpm)
      send(engine, close, close)
      const start = engine.snapshot()
      expect(start).toMatchObject({ closeWaiting: true, breakerClosed: false })
      expect(start.slip).toBeCloseTo(rpm, 1)
      untilClosed(engine)
      const now = engine.snapshot()
      expect(now.plantTime - start.plantTime).toBeCloseTo(((1 - start.synchroscopePhase) * 60) / rpm, -0.5)
      expect(now).toMatchObject({
        closeWaiting: false,
        rotorSpeed: 3000,
        slip: 0,
        synchroscopePhase: 0,
        turbineSpeedSetting: null,
        turbineSpeedTrim: 0,
      })
      run(engine, 60)
      expect(engine.snapshot()).toMatchObject({ slip: 0, synchroscopePhase: 0 })
      expect(
        texts(engine).filter((text) => text === "Generator breaker waiting for 12 o'clock"),
      ).toHaveLength(1)
      expect(texts(engine).filter((text) => text === "Generator breaker closed")).toHaveLength(1)
    },
  )

  it("closes at the same plant time at every playback speed", () => {
    const closedAt = ([1, 10, 300] as const).map((speed) => {
      const engine = trimmed(atSpeed(), 2)
      send(engine, { type: "setSpeed", speed }, close)
      untilClosed(engine)
      return engine.snapshot().plantTime
    })
    expect(new Set(closedAt).size).toBe(1)
  })

  it.each([
    ["the speed leaves the band", [trim(-1), trim(-1)], "turbine not at 3001 to 3003 rpm"],
    ["the turbine trips", [{ type: "tripTurbine" }], "turbine tripped"],
  ] as const)("cancels a waiting ARM when %s, with the reason", (_when, commands, reason) => {
    const engine = trimmed(atSpeed(), 2)
    send(engine, close, ...commands)
    run(engine, 2)
    const now = engine.snapshot()
    expect(now).toMatchObject({ closeWaiting: false, breakerClosed: false })
    expect(now.synchronisingRefusal).toBe(`Breaker close cancelled: ${reason}`)
    expect(texts(engine)).toContain(`Breaker close cancelled: ${reason}`)
    expect(now.status).toContain(`Breaker close cancelled: ${reason}`)
    run(engine, 90)
    expect(engine.snapshot().breakerClosed).toBe(false)
  })

  it("takes ARM again after a cancel, and closes once the speed is back in the band", () => {
    const engine = trimmed(atSpeed(), 2)
    send(engine, close, trim(-1), trim(-1))
    run(engine, 30)
    trimmed(engine, 2)
    send(engine, close)
    expect(engine.snapshot()).toMatchObject({ closeWaiting: true, breakerClosed: false })
    untilClosed(engine)
    expect(engine.snapshot()).toMatchObject({ slip: 0, synchroscopePhase: 0, scram: null })
  })

  it("gives up a waiting ARM at OPEN", () => {
    const engine = trimmed(atSpeed(), 2)
    send(engine, close, open)
    expect(engine.snapshot()).toMatchObject({ closeWaiting: false, synchronisingRefusal: null })
    expect(texts(engine)).toContain("Generator breaker close cancelled by OPEN")
    run(engine, 90)
    expect(engine.snapshot().breakerClosed).toBe(false)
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
    let fastest = 0
    for (let second = 0; second < 300; second++) {
      run(engine, 1)
      fastest = Math.max(fastest, Math.abs(engine.snapshot().rotorSpeed - 3000))
    }
    expect(fastest).toBeLessThan(5)
    const now = engine.snapshot()
    expect(now).toMatchObject({ turbineTripped: false, scram: null })
    expect(now.rotorSpeed).toBeCloseTo(3000, 0)
    expect(now.turbineSteamFlow).toBeCloseTo(19.8, 0)
    // The bypass takes the steam that the turbine leaves
    expect(now.bypassOpening).toBeGreaterThan(10)
    expect(now.steamPressure).toBeCloseTo(76.3, 0)
  })

  it("is refused above 10 % turbine load, with unload first", () => {
    const engine = onGrid(rate(5), setpoint(11))
    run(engine, 90)
    expect(engine.send(open)).toEqual(refused("Breaker open refused: unload first"))
    expect(engine.snapshot().status).toContain("Breaker open refused: unload first")
    run(engine, 60)
    const now = engine.snapshot()
    expect(now).toMatchObject({ breakerClosed: true, loadSetpoint: 11, loadRate: 5, rotorSpeed: 3000 })
    expect(now.turbineLoad).toBeCloseTo(11, 6)
    expect(texts(engine)).not.toContain("Generator breaker opened")
  })

  it("leaves the steam to the relief valve alone when the isolation valves shut at 30 % load", () => {
    const engine = onGrid(rate(5), setpoint(30))
    for (let second = 0; second < 600; second++) {
      const { blockableScrams, blockedScrams } = engine.snapshot()
      for (const scram of blockableScrams)
        if (scram !== "source-range" && !blockedScrams.includes(scram))
          send(engine, { type: "blockScram", scram, on: true })
      run(engine, 1)
    }
    expect(engine.snapshot().turbineLoad).toBeCloseTo(30, 6)
    // Measured: 31.9 % reactor power
    expect(engine.snapshot().power).toBeCloseTo(31.9, 0)

    send(engine, { type: "switchIsolationValves", open: false })
    let relief = 0
    let peak = 0
    for (let second = 0; second < 900; second++) {
      run(engine, 1)
      relief = Math.max(relief, engine.snapshot().steamReliefValveOpening)
      peak = Math.max(peak, engine.snapshot().steamPressure)
    }
    // Measured: the relief valve 53 % open at most, 79.7 bar, no safety valve
    expect(relief).toBeGreaterThan(30)
    expect(peak).toBeLessThan(82.7)
    expect(engine.snapshot().scram).toBeNull()
    expect(texts(engine)).toContain("Alarm: Steam relief valve open")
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

describe("the speed trim", () => {
  it("moves the speed by 1 rpm a press, from 2995 to 3005 rpm", () => {
    const engine = trimmed(atSpeed(), 5)
    expect(engine.snapshot().rotorSpeed).toBeCloseTo(3005, 1)
    expect(engine.send(trim(1))).toEqual(refused("Speed trim refused: not from 2995 to 3005 rpm"))
    expect(texts(engine)).toContain("Speed trim to 3005 rpm")
    for (let press = 0; press < 10; press++) send(engine, trim(-1))
    expect(engine.send(trim(-1))).toEqual(refused("Speed trim refused: not from 2995 to 3005 rpm"))
    run(engine, 30)
    expect(engine.snapshot()).toMatchObject({ turbineSpeedTrim: -5, turbineSpeedSetting: 3000 })
    expect(engine.snapshot().rotorSpeed).toBeCloseTo(2995, 1)
  })

  it.each([
    ["a trip", [{ type: "tripTurbine" }]],
    ["choosing a speed", [{ type: "setTurbineSpeed", speed: 3000 }]],
  ] as const)("goes back to 3000 rpm on %s", (_on, commands) => {
    const engine = trimmed(atSpeed(), 2)
    send(engine, ...commands)
    expect(engine.snapshot().turbineSpeedTrim).toBe(0)
  })

  it("is refused tripped, at another speed and with the breaker closed", () => {
    const engine = createEngine("power-10")
    expect(engine.send(trim(1))).toEqual(refused("Speed trim refused: turbine tripped"))
    expect(engine.snapshot().synchronisingRefusal).toBe("Speed trim refused: turbine tripped")
    send(engine, { type: "resetTurbine" })
    const notAtSpeed = refused("Speed trim refused: turbine speed not set to 3000 rpm")
    expect(engine.send(trim(1))).toEqual(notAtSpeed)
    send(engine, { type: "setTurbineSpeed", speed: 500 })
    expect(engine.send(trim(1))).toEqual(notAtSpeed)
    expect(onGrid().send(trim(1))).toEqual(refused("Speed trim refused: generator on the grid"))
  })
})

describe("the synchroscope", () => {
  it("rests at 6 o'clock away from the speed of the grid, and turns with the slip near it", () => {
    const engine = createEngine("power-10")
    expect(engine.snapshot()).toMatchObject({ synchroscopePhase: 0.5, slip: -2995 })
    const running = trimmed(atSpeed(), 2)
    const before = running.snapshot().synchroscopePhase
    run(running, 15)
    expect((running.snapshot().synchroscopePhase - before + 1) % 1).toBeCloseTo(0.5, 2)
    send(running, { type: "tripTurbine" })
    run(running, 120)
    expect(running.snapshot().synchroscopePhase).toBe(0.5)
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

  it("is the steam flow in percent of 1743 kg/s, whatever the steam pressure", () => {
    const engine = onGrid(rate(5), setpoint(20))
    run(engine, 240)
    const before = engine.snapshot()
    expect(before.turbineSteamFlow).toBeCloseTo(0.2 * FULL_LOAD_TURBINE_STEAM, 6)
    run(engine, 300)
    const now = engine.snapshot()
    expect(before.steamPressure - now.steamPressure).toBeGreaterThan(0.1)
    expect(now.turbineSteamFlow).toBeCloseTo(0.2 * FULL_LOAD_TURBINE_STEAM, 6)
    expect(now.turbineValveOpening).toBeGreaterThan(before.turbineValveOpening)
  })

  it("takes setpoints from 5 to 100 % in whole steps, and the rates 1, 3 and 5", () => {
    const engine = createEngine("power-10")
    for (const percent of [4, 101, Number.NaN])
      expect(engine.send(setpoint(percent))).toEqual(refused("Load setpoint refused: not from 5 to 100 %"))
    expect(engine.send(rate(2 as 1))).toEqual(refused("No load rate 2 %/min"))
    send(engine, setpoint(99.6), rate(3), rate(3))
    expect(engine.snapshot()).toMatchObject({ loadSetpoint: 100, loadRate: 3 })
    expect(texts(engine)).toContain("Turbine load setpoint 100 %")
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
    const rotor = createRotor(3002)
    const control = createSpeedControl(rotor.speed)
    const generator = createGenerator(control, rotor)
    control.reset()
    expect(generator.close()).toBeNull()
    for (let step = 0; step < 61 / STEP_SECONDS; step++) generator.synchronise(STEP_SECONDS)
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

describe("the load drop for scenarios", () => {
  const drop = (percent: number) => ({ type: "scenarioLoadDrop", percent }) as const

  it("steps the turbine load down at once, and load control keeps it there", () => {
    const engine = createEngine("power-100")
    send(engine, drop(50))
    run(engine, 1)
    expect(engine.snapshot().turbineLoad).toBeCloseTo(50, 0)
    run(engine, 120)
    expect(engine.snapshot()).toMatchObject({ loadSetpoint: 50, breakerClosed: true })
    expect(engine.snapshot().turbineLoad).toBeCloseTo(50, 0)
    expect(texts(engine)).toContain("Turbine load dropped to 50 % by a scenario")
  })

  it("is refused upwards, below the minimum load and with the breaker open", () => {
    const engine = createEngine("power-100")
    for (const percent of [100, 4, Number.NaN])
      expect(engine.send(drop(percent))).toEqual(refused("Load drop refused: not from 5 % to below the load"))
    expect(createEngine("power-10").send(drop(5))).toEqual(refused("Load drop refused: breaker open"))
  })
})

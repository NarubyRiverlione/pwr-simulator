import { describe, expect, it } from "vitest"
import { BYPASS_SETPOINT } from "./bypass.ts"
import { createCondenser } from "./condenser.ts"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { atPressure } from "./saturation.ts"
import {
  AIR_LEAK,
  ATMOSPHERE,
  createVacuum,
  SEAL_WATER_TEMPERATURE,
  STANDBY_START,
  type VacuumSwitch,
} from "./vacuum.ts"
import { saturationPressure } from "./water/index.ts"

const COOLED = [true, true, true, true]
const NO_STEAM = { flow: 0, enthalpy: atPressure(BYPASS_SETPOINT).steamEnthalpy }
const OFF: readonly VacuumSwitch[] = ["off", "off", "off"]
const SEAL = saturationPressure(SEAL_WATER_TEMPERATURE) * 1000

const condenserWith = (switches: readonly VacuumSwitch[], record?: (text: string) => void) =>
  createCondenser(COOLED, NO_STEAM, record ? { switches, record } : { switches })
type Condenser = ReturnType<typeof createCondenser>
const pressure = (condenser: Condenser) => condenser.readout().condenserPressure
const run = (condenser: Condenser, seconds: number, dt = 1) => {
  for (let t = 0; t < seconds; t += dt) condenser.step(NO_STEAM, dt)
}
// Seconds with this many pumps on, from the atmosphere down to this pressure
const pullDown = (pumps: number, to: number) => {
  const condenser = condenserWith(OFF)
  for (let pump = 0; pump < pumps; pump++) condenser.switchVacuumPump(pump, "on")
  let seconds = 0
  while (pressure(condenser) > to && seconds < 40_000) {
    condenser.step(NO_STEAM, 1)
    seconds++
  }
  return seconds
}

describe("air in the condenser", () => {
  it("puts the pressure of the air on top of that of the steam, and leaves the temperature", () => {
    const { condenserPressure, condenserTemperature } = condenserWith(OFF).readout()
    expect(condenserPressure).toBeCloseTo(ATMOSPHERE, 6)
    expect(condenserTemperature).toBe(12)
  })

  it("is pulled from the atmosphere to 169 mbar in about 50 minutes with three pumps", () => {
    const minutes = pullDown(3, 169) / 60
    expect(minutes).toBeGreaterThan(45)
    expect(minutes).toBeLessThan(55)
  })

  it("takes about 2.5 hours with one pump", () => {
    const hours = pullDown(1, 169) / 3600
    expect(hours).toBeGreaterThan(2.25)
    expect(hours).toBeLessThan(2.75)
  })

  it("is pulled no lower than the vapour pressure of the seal water", () => {
    const condenser = condenserWith(["on", "on", "on"])
    run(condenser, 36_000)
    expect(pressure(condenser)).toBeCloseTo(SEAL, 1)
  })

  it("leaks in slowly, over hours, with all pumps off", () => {
    const condenser = condenserWith(["on", "on", "off"])
    const before = pressure(condenser)
    condenser.switchVacuumPump(0, "off")
    condenser.switchVacuumPump(1, "off")
    run(condenser, 3600)
    expect(pressure(condenser) - before).toBeGreaterThan(5)
    expect(pressure(condenser) - before).toBeLessThan(12)
    run(condenser, 11 * 3600)
    expect(pressure(condenser)).toBeLessThan(169)
  })

  it("leaks in no further than the atmosphere", () => {
    const condenser = condenserWith(["on", "off", "off"])
    condenser.switchVacuumPump(0, "off")
    run(condenser, 1_000_000, 100)
    expect(pressure(condenser)).toBeCloseTo(ATMOSPHERE, 6)
  })

  it("stays put with two pumps against the leak", () => {
    const condenser = condenserWith(["on", "on", "standby"])
    const before = pressure(condenser)
    expect(before).toBeGreaterThan(SEAL)
    run(condenser, 36_000, 0.1)
    expect(pressure(condenser)).toBeCloseTo(before, 6)
    expect(AIR_LEAK).toBeGreaterThan(0)
  })

  it("stays stable and above the seal water on a long step", () => {
    const condenser = condenserWith(["on", "on", "on"])
    run(condenser, 1_000_000, 100_000)
    expect(pressure(condenser)).toBeCloseTo(SEAL, 6)
    const vacuum = createVacuum(["on", "off", "off"], { temperature: 12, steam: 14 })
    vacuum.step(1e9, { temperature: 12, steam: 100 })
    expect(vacuum.airPressure(12)).toBeGreaterThan(0)
  })
})

describe("air past open glands", () => {
  // A running plant: bypass steam that condenses at 20 °C
  const RUNNING = { flow: 425, enthalpy: NO_STEAM.enthalpy }

  // Section 4 of the research
  it.each([
    [3, 326],
    [2, 477],
    [1, 932],
  ])("settles with %i vacuum pumps at %i mbar", (pumps, mbar) => {
    const condenser = createCondenser(COOLED, RUNNING, { switches: OFF })
    for (let pump = 0; pump < pumps; pump++) condenser.switchVacuumPump(pump, "on")
    for (let second = 0; second < 6 * 3600; second += 10) condenser.step(RUNNING, 10, undefined, false)
    expect(condenser.temperature()).toBeCloseTo(20, 0)
    expect(Math.abs(pressure(condenser) - mbar)).toBeLessThan(mbar * 0.01)
  })

  it("goes no further than the atmosphere against a pump on a warm condenser", () => {
    const warm = { temperature: 60, steam: 199 }
    const vacuum = createVacuum(["on", "off", "off"], warm)
    vacuum.step(1e9, warm, false)
    expect(vacuum.airPressure(60)).toBeCloseTo(ATMOSPHERE - 199, 6)
  })
})

describe("standby", () => {
  it("starts the pump at 133 mbar, logs it, and keeps it running until the operator switches it", () => {
    const log: string[] = []
    const condenser = condenserWith(["on", "off", "standby"], (text) => log.push(text))
    condenser.switchVacuumPump(0, "off")
    while (!condenser.readout().vacuumPumps[2]) {
      expect(pressure(condenser)).toBeLessThan(STANDBY_START)
      condenser.step(NO_STEAM, 60)
    }
    expect(pressure(condenser)).toBeGreaterThanOrEqual(STANDBY_START)
    expect(log).toEqual(["Vacuum pump 3 started from standby"])
    expect(condenser.readout().vacuumSwitches).toEqual(["off", "off", "standby"])
    run(condenser, 36_000)
    expect(pressure(condenser)).toBeLessThan(STANDBY_START)
    expect(condenser.readout().vacuumPumps).toEqual([false, false, true])
    condenser.switchVacuumPump(2, "standby")
    expect(condenser.readout().vacuumPumps[2]).toBe(true)
    condenser.switchVacuumPump(2, "off")
    expect(condenser.readout().vacuumPumps[2]).toBe(false)
    expect(log).toHaveLength(1)
  })

  it("refuses a pump it does not have", () => {
    const condenser = condenserWith(OFF)
    expect(condenser.switchVacuumPump(3, "on")).toBe("No vacuum pump 4")
    expect(condenser.switchVacuumPump(0.5, "on")).toBe("No vacuum pump 1.5")
  })
})

const step = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
}

describe("vacuum pumps in the engine", () => {
  it("starts cold shutdown full of air with the pumps off", () => {
    const snapshot = createEngine("cold-shutdown").snapshot()
    expect(snapshot.vacuumSwitches).toEqual(OFF)
    expect(snapshot.vacuumPumps).toEqual([false, false, false])
    expect(snapshot.condenserPressure).toBeCloseTo(ATMOSPHERE, 6)
  })

  it.each(["hot-standby", "critical", "power-1", "power-10", "power-100"] as const)(
    "starts %s with two pumps on, one on standby and a vacuum",
    (preset) => {
      const snapshot = createEngine(preset).snapshot()
      expect(snapshot.vacuumSwitches).toEqual(["on", "on", "standby"])
      expect(snapshot.vacuumPumps).toEqual([true, true, false])
      expect(snapshot.condenserPressure).toBeLessThan(50)
    },
  )

  it("lets the pressure rise slowly with all pumps off", () => {
    const engine = createEngine("hot-standby")
    const before = engine.snapshot().condenserPressure
    for (let pump = 0; pump < 3; pump++) engine.send({ type: "switchVacuumPump", pump, position: "off" })
    step(engine, 3600)
    const rise = engine.snapshot().condenserPressure - before
    expect(rise).toBeGreaterThan(5)
    expect(rise).toBeLessThan(12)
  }, 30_000)

  it("logs a change of the switch, and the start from standby after it", () => {
    const engine = createEngine("cold-shutdown")
    engine.send({ type: "switchVacuumPump", pump: 1, position: "standby" })
    engine.send({ type: "switchVacuumPump", pump: 1, position: "standby" })
    step(engine, 1)
    expect(engine.snapshot().vacuumPumps).toEqual([false, true, false])
    expect(engine.snapshot().log.map((entry) => entry.text)).toEqual([
      "Reactor tripped at start: steam generator level low",
      "Vacuum pump 2 switched to STANDBY",
      "Vacuum pump 2 started from standby",
    ])
    expect(engine.send({ type: "switchVacuumPump", pump: 7, position: "on" })).toEqual({
      ok: false,
      reason: "No vacuum pump 8",
    })
  })
})

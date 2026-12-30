/**
 * The oil of a rotor at speed (ADR 0021): the standby and the shaft oil pump on the one lube oil pressure, the jacking
 * oil pump that stops at speed, and what a coast-down does with and without them.
 */
import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Command, Engine, Snapshot } from "./engine.ts"
import { createTurbineOil } from "./turbineOil.ts"
import type { LubeOilSwitch, TurbineOilStart } from "./turbineOil.ts"

// An oil system alone, with the rotor at a speed that the test picks
function plant(start: TurbineOilStart) {
  const log: string[] = []
  const oil = createTurbineOil(start, (text) => log.push(text))
  let lowest = Number.POSITIVE_INFINITY
  const run = (seconds: number, rotorSpeed: number) => {
    for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) {
      oil.step(STEP_SECONDS, rotorSpeed)
      lowest = Math.min(lowest, oil.readout().lubeOilPressure)
    }
    return oil.readout()
  }
  return { oil, run, log, lowest: () => lowest }
}
const starting = (lubeOilSwitch: LubeOilSwitch, jackingOilPump = false) =>
  plant({ lubeOilSwitch, jackingOilPump })

const STARTED = "Lube oil pump started from standby"

describe("the lube oil pump on standby", () => {
  it("starts at standstill, with its switch left on STANDBY", () => {
    const { oil, run, log } = starting("off")
    oil.switchLubeOilPump("standby")
    expect(oil.readout()).toMatchObject({ lubeOilSwitch: "standby", lubeOilPump: false })
    expect(run(5.1, 0)).toMatchObject({ lubeOilSwitch: "standby", lubeOilPump: true, lubeOilPressure: 1.1 })
    expect(log).toEqual(["Lube oil pump switched to STANDBY", STARTED])
  })

  it("starts before the pressure falls below 0.8 bar, and then stays running", () => {
    const { oil, run, lowest } = starting("on")
    oil.switchLubeOilPump("standby")
    expect(run(2.5, 5).lubeOilPump).toBe(false)
    expect(run(0.5, 5).lubeOilPump).toBe(true)
    expect(run(60, 3000)).toMatchObject({ lubeOilPump: true, lubeOilPressure: 1.1 })
    expect(lowest()).toBeGreaterThanOrEqual(0.8)
    expect(lowest()).toBeLessThan(0.82)
  })

  it("is back on standby only by way of OFF or ON, where it starts again without the shaft oil pump", () => {
    const { oil, run, log } = starting("standby")
    run(10, 0)
    oil.switchLubeOilPump("standby")
    expect(oil.readout().lubeOilPump).toBe(true)
    oil.switchLubeOilPump("on")
    oil.switchLubeOilPump("standby")
    expect(oil.readout().lubeOilPump).toBe(false)
    expect(run(10, 3000).lubeOilPump).toBe(false)
    expect(run(10, 0).lubeOilPump).toBe(true)
    expect(log.filter((text) => text === STARTED)).toHaveLength(2)
  })
})

describe("the shaft oil pump", () => {
  it.each([
    [2700, 1.1],
    [2699, 0],
  ])("gives at %f rpm a lube oil pressure of %f bar, with the motor pump off", (speed, pressure) => {
    const { run } = starting("off")
    expect(run(10, speed)).toMatchObject({ lubeOilPressure: pressure, lubeOilPump: false })
  })

  it("lets the pressure run down below 2700 rpm", () => {
    const { run } = starting("off")
    run(6, 3000)
    expect(run(5, 2000).lubeOilPressure).toBeCloseTo(0.55)
  })
})

describe("the jacking oil pump at speed", () => {
  it("stops above 600 rpm with its switch left ON and starts again below it", () => {
    const { run, log } = starting("on", true)
    expect(run(10, 600).jackingOilPumpRunning).toBe(true)
    expect(run(10, 601)).toMatchObject({
      jackingOilPump: true,
      jackingOilPumpRunning: false,
      jackingOilPressure: 0,
    })
    // Not yet: a little below, so that it cannot flutter
    expect(run(10, 596).jackingOilPumpRunning).toBe(false)
    expect(run(10, 594)).toMatchObject({ jackingOilPumpRunning: true, jackingOilPressure: 90 })
    expect(log).toEqual([
      "Jacking oil pump stopped: rotor above 600 rpm",
      "Jacking oil pump started: rotor below 600 rpm",
    ])
  })

  it("is switched on and off above 600 rpm without running", () => {
    const { oil, run, log } = starting("on")
    run(1, 1500)
    expect(oil.switchJackingOilPump(true)).toBeNull()
    expect(run(10, 1500)).toMatchObject({ jackingOilPump: true, jackingOilPumpRunning: false })
    oil.switchJackingOilPump(false)
    run(1, 100)
    expect(log).toEqual(["Jacking oil pump switched ON: stopped above 600 rpm", "Stopped jacking oil pump"])
  })

  it("is switched off by lost lube oil also while stopped for the speed", () => {
    const { oil, run } = starting("on", true)
    run(1, 1500)
    oil.switchLubeOilPump("off")
    expect(run(10, 1500)).toMatchObject({ jackingOilPump: false, jackingOilPumpRunning: false })
  })
})

const HOUR = 3600

// Run up to 3000 rpm from 10 %, then these commands, and watched until the rotor stands
function coastDown(...commands: Command[]) {
  const engine = createEngine("power-10")
  engine.send({ type: "resetTurbine" })
  engine.send({ type: "setTurbineSpeed", speed: 3000 })
  run(engine, 900)
  for (const command of commands) engine.send(command)
  engine.send({ type: "tripTurbine" })
  return engine
}

function run(engine: Engine, seconds: number) {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
  return engine.snapshot()
}

function until(engine: Engine, stands: (snapshot: Snapshot) => boolean) {
  for (let second = 0; second < 2 * HOUR; second++) {
    const snapshot = run(engine, 1)
    if (stands(snapshot)) return snapshot
  }
  throw new Error("Not reached")
}

const warnings = ({ alarms }: Snapshot) => alarms.map(({ id }) => id)

describe("a coast-down with the lube oil pump on standby", () => {
  it("hands the oil over without a warning and puts the rotor back on turning gear", () => {
    const engine = coastDown({ type: "switchLubeOilPump", position: "standby" })
    const jackingStopped = engine.snapshot()
    expect(jackingStopped).toMatchObject({ jackingOilPump: true, jackingOilPumpRunning: false })
    const started = until(engine, (s) => s.lubeOilPump)
    expect(started.rotorSpeed).toBeGreaterThan(2650)
    expect(started.rotorSpeed).toBeLessThan(2700)
    expect(warnings(started)).toEqual([])
    const jacking = until(engine, (s) => s.jackingOilPumpRunning)
    expect(jacking.rotorSpeed).toBeLessThan(600)
    expect(jacking.rotorSpeed).toBeGreaterThan(590)
    const rest = until(engine, (s) => s.turningGearEngaged)
    expect(rest).toMatchObject({ turningGear: true, lubeOilPump: true })
    expect(rest.rotorSpeed).toBeLessThan(1)
    expect(run(engine, 60)).toMatchObject({ rotorSpeed: 5, turningGearEngaged: true })
    expect(warnings(engine.snapshot())).toEqual([])
  })
})

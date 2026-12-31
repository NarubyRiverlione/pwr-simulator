/**
 * The long whole-plant runs of src/engine/coastDown.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../../../src/engine/engine.ts"
import type { Command, Engine, Snapshot } from "../../../src/engine/engine.ts"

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

/**
 * The long whole-plant runs of src/engine/generator.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../../../src/engine/engine.ts"
import type { Command, Engine } from "../../../src/engine/engine.ts"

const close = { type: "closeBreaker" } as const
const trim = (by: -1 | 1) => ({ type: "trimSpeed", by }) as const
const setpoint = (percent: number, held = false) => ({ type: "setLoadSetpoint", percent, held }) as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}

const send = (engine: Engine, ...commands: Command[]) => {
  for (const command of commands) expect(engine.send(command)).toEqual({ ok: true })
}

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
})

import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Command, Engine } from "./engine.ts"
import { PRESETS } from "./presets.ts"
import type { PresetId } from "./presets.ts"

const OFFSETS = [-0.4, -0.2, 0.2, 0.4] as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}

const send = (engine: Engine, ...commands: Command[]) => {
  for (const command of commands) expect(engine.send(command)).toEqual({ ok: true })
}

// The 10 % preset with this offset, reset and run up to this speed
function atSpeed(speedOffset: number, speed: 500 | 1500 | 3000 = 3000): Engine {
  const engine = createEngine()
  send(engine, { type: "loadPreset", preset: "power-10", speedOffset })
  send(engine, { type: "resetTurbine" }, { type: "setTurbineSpeed", speed })
  run(engine, 660)
  return engine
}

function trimmed(engine: Engine, rpm: number): Engine {
  for (let press = 0; press < Math.abs(rpm); press++)
    send(engine, { type: "trimSpeed", by: rpm < 0 ? -1 : 1 })
  run(engine, 30)
  return engine
}

function untilClosed(engine: Engine, seconds: number) {
  for (let step = 0; step < seconds / STEP_SECONDS && !engine.snapshot().breakerClosed; step++) engine.step()
  expect(engine.snapshot().breakerClosed).toBe(true)
}

describe("the speed offset", () => {
  it.each(Object.keys(PRESETS) as PresetId[])(
    "goes in with the preset %s, and is 0 without one",
    (preset) => {
      const engine = createEngine(preset)
      expect(engine.snapshot().speedOffset).toBe(0)
      send(engine, { type: "loadPreset", preset, speedOffset: -0.3 })
      expect(engine.snapshot().speedOffset).toBe(-0.3)
      send(engine, { type: "loadPreset", preset })
      expect(engine.snapshot().speedOffset).toBe(0)
    },
  )

  it("leaves the speed at 3000 rpm without one", () => {
    expect(atSpeed(0).snapshot().slip).toBeCloseTo(0, 1)
  })

  it.each(OFFSETS)("holds 3000 rpm and %f, and turns the synchroscope that way", (offset) => {
    const engine = atSpeed(offset)
    const before = engine.snapshot()
    expect(before.rotorSpeed).toBeCloseTo(3000 + offset, 1)
    expect(Math.round(before.rotorSpeed)).toBe(3000)
    expect(before.slip).toBeCloseTo(offset, 1)
    run(engine, 30)
    // Clockwise while fast: a positive part of a turn
    const turned = engine.snapshot().synchroscopePhase - before.synchroscopePhase
    expect(turned - Math.round(turned)).toBeCloseTo((offset * 30) / 60, 2)
  })

  it.each([500, 1500] as const)("does not act at %i rpm", (speed) => {
    for (const offset of [-0.4, 0.4])
      expect(atSpeed(offset, speed).snapshot().rotorSpeed).toBeCloseTo(speed, 1)
  })

  it.each(OFFSETS)("is refused by ARM with %f and a trim of 0 or 4 rpm", (offset) => {
    for (const rpm of [0, 4]) {
      const engine = trimmed(atSpeed(offset), rpm)
      expect(engine.send({ type: "closeBreaker" })).toEqual({
        ok: false,
        reason: "Breaker close refused: turbine not at 3001 to 3003 rpm",
      })
    }
  })

  it.each(OFFSETS)("closes with %f and a trim of 1, 2 or 3 rpm", (offset) => {
    for (const rpm of [1, 2, 3]) {
      const engine = trimmed(atSpeed(offset), rpm)
      send(engine, { type: "closeBreaker" })
      untilClosed(engine, 101)
    }
  })

  it.each([-0.4, 0.4])("is gone on the grid with %f, and back after OPEN", (offset) => {
    const engine = trimmed(atSpeed(offset), 2)
    send(engine, { type: "closeBreaker" })
    untilClosed(engine, 40)
    run(engine, 60)
    expect(engine.snapshot()).toMatchObject({ rotorSpeed: 3000, slip: 0 })
    send(engine, { type: "openBreaker" })
    run(engine, 120)
    expect(engine.snapshot().rotorSpeed).toBeCloseTo(3000 + offset, 1)
  })

  it.each([-0.4, 0.4])("leaves the overspeed test accepted with %f", (offset) => {
    const engine = atSpeed(offset)
    send(engine, { type: "setTurbineSpeed", speed: "overspeed" })
    run(engine, 90)
    expect(engine.snapshot()).toMatchObject({ turbineTripped: true, turbineTripCause: "overspeed" })
  })
})

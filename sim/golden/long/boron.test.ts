/**
 * The long whole-plant runs of src/engine/boron.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../../../src/engine/engine.ts"
import type { Command, Engine } from "../../../src/engine/engine.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) engine.step()
  return engine.snapshot()
}

const borate = (litres: number): Command => ({ type: "startInjection", kind: "borate", litres })
const dilute = (litres: number): Command => ({ type: "startInjection", kind: "dilute", litres })

describe("neutron level alarm", () => {
  const lit = (engine: Engine) => engine.snapshot().alarms.some(({ id }) => id === "count-rate-rising")

  it("starts over when a preset is loaded", () => {
    const engine = createEngine("hot-standby")
    engine.send(dilute(60_000))
    run(engine, 3 * 3600)
    expect(lit(engine)).toBe(true)
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    run(engine, 1)
    expect(lit(engine)).toBe(false)
  })
})

describe("cold shutdown margin warning", () => {
  // Run until the warning changes, and give the boron then. A look a second: a snapshot every step is what costs, and
  // the boron moves by 0.02 ppm in a second
  const boronWhen = (engine: Engine, state: "new" | "cleared") => {
    for (let second = 0; second < 4 * 3600; second++) {
      if (run(engine, 1).alarms.some(({ id, state: is }) => id === "cold-margin-low" && is === state))
        return engine.snapshot().boron
    }
    throw new Error(`no ${state} warning`)
  }

  it.each(["cold-shutdown", "hot-standby", "critical"] as const)(
    "comes on at about 680 ppm diluting from %s and clears at about 690 ppm",
    (preset) => {
      const engine = createEngine(preset)
      engine.send(dilute(60_000))
      expect(boronWhen(engine, "new")).toBeCloseTo(682, 0)
      engine.send({ type: "stopInjection" })
      engine.send(borate(5000))
      expect(boronWhen(engine, "cleared")).toBeCloseTo(689, 0)
    },
  )
})

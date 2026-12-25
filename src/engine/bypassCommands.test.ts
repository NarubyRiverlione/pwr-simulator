import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
}

describe("bypass commands", () => {
  it("switches to manual at the present opening and back, without a jump", () => {
    const engine = createEngine("power-10")
    const { bypassOpening } = engine.snapshot()
    expect(engine.snapshot()).toMatchObject({ bypassMode: "automatic", bypassDemand: null })

    expect(engine.send({ type: "setBypassMode", mode: "manual" })).toEqual({ ok: true })
    expect(engine.snapshot()).toMatchObject({ bypassMode: "manual", bypassDemand: bypassOpening })
    expect(engine.send({ type: "setBypassOpening", percent: 40 })).toEqual({ ok: true })
    run(engine, 30)
    const open = engine.snapshot()
    expect(open.bypassOpening).toBeCloseTo(40, 9)
    expect(open.steamPressure).toBeLessThan(76)

    engine.send({ type: "setBypassMode", mode: "automatic" })
    expect(engine.snapshot().bypassSetpoint).toBe(76.3)
    engine.step()
    expect(engine.snapshot().bypassOpening).toBeCloseTo(40, 9)
    run(engine, 30)
    expect(engine.snapshot().bypassOpening).toBeLessThan(39)
  })

  it("refuses a value out of range with the reason on the status, which letting go leaves", () => {
    const engine = createEngine("hot-standby")
    const reason = "Bypass setpoint refused: not from 5 to 76.3 bar"
    expect(engine.send({ type: "setBypassSetpoint", bar: 90 })).toEqual({ ok: false, reason })
    expect(engine.send({ type: "releaseBypassKnob" })).toEqual({ ok: true })
    expect(engine.snapshot().status).toContain(reason)
    expect(engine.snapshot().bypassSetpoint).toBe(76.3)
    expect(engine.send({ type: "setBypassOpening", percent: 5 }).ok).toBe(false)
  })

  it("logs the mode and one entry for a turn of the knob", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "setBypassSetpoint", bar: 75, held: true })
    run(engine, 2)
    engine.send({ type: "setBypassSetpoint", bar: 70, held: true })
    engine.send({ type: "releaseBypassKnob" })
    engine.send({ type: "setBypassMode", mode: "manual" })
    expect(engine.snapshot().log.map((entry) => entry.text)).toEqual([
      "Bypass setpoint 70.0 bar",
      "Bypass valve manual",
    ])
  })

  it("comes back in automatic at 76.3 bar with a loaded preset", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "setBypassSetpoint", bar: 60 })
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    expect(engine.snapshot()).toMatchObject({
      bypassMode: "automatic",
      bypassSetpoint: 76.3,
      bypassDemand: null,
    })
    // The loaded valve still writes to the log
    engine.send({ type: "setBypassMode", mode: "manual" })
    expect(engine.snapshot().log.map((entry) => entry.text)).toContain("Bypass valve manual")
  })

  it("takes commands while paused", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "setSpeed", speed: 0 })
    expect(engine.send({ type: "setBypassMode", mode: "manual" })).toEqual({ ok: true })
    expect(engine.send({ type: "setBypassOpening", percent: 30 })).toEqual({ ok: true })
    expect(engine.snapshot().bypassDemand).toBe(30)
  })
})

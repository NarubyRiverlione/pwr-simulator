import { describe, expect, it } from "vitest"
import { coolBelowShutOff } from "../../sim/operators.ts"
import { bypassFlow } from "./bypass.ts"
import { FULL_POWER_MW } from "./core/core.ts"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { tabledFeedwaterEnthalpy } from "./feedwater.ts"
import { atPressure } from "./saturation.ts"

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

describe("bypass shut-off and override commands", () => {
  const BLOCK = "BYPASS SHUT OFF: COOLANT COLD"
  it("is shut off on a cold coolant: says why on the status, without an alarm, and has no room", () => {
    const engine = coolBelowShutOff()
    const cold = engine.snapshot()
    expect(cold).toMatchObject({ bypassMaxOpening: 0, bypassOverride: false, bypassLimit: 0, alarms: [] })
    expect(cold.status).toContain(BLOCK)
    expect(createEngine("hot-standby").snapshot().status).not.toContain(BLOCK)
  })

  it("refuses an opening while shut off and changes nothing", () => {
    const engine = coolBelowShutOff()
    engine.send({ type: "setBypassMode", mode: "manual" })
    const reason = "Bypass opening refused: shut off, coolant cold"
    expect(engine.send({ type: "setBypassOpening", percent: 30 })).toEqual({ ok: false, reason })
    expect(engine.snapshot()).toMatchObject({ bypassDemand: 0, bypassOpening: 0 })
    expect(engine.snapshot().status).toContain(reason)
  })

  it("takes the override at any temperature, logs it and drops it with a loaded preset", () => {
    for (const preset of ["cold-shutdown", "hot-standby"] as const) {
      const engine = createEngine(preset)
      expect(engine.send({ type: "switchBypassOverride", on: true })).toEqual({ ok: true })
      engine.send({ type: "switchBypassOverride", on: true })
      expect(engine.snapshot().bypassOverride).toBe(true)
      const actions = engine.snapshot().log.filter((entry) => entry.kind === "action")
      const start = preset === "cold-shutdown" ? ["Reactor tripped at start: steam generator level low"] : []
      expect(actions.map((entry) => entry.text)).toEqual([...start, "Bypass override on"])
      run(engine, 60)
      expect(engine.snapshot().bypassOverride).toBe(true)
      engine.send({ type: "loadPreset", preset })
      expect(engine.snapshot().bypassOverride).toBe(false)
    }
  })

  it("has a quarter of the valve as its room with the override on a cold coolant", () => {
    const engine = coolBelowShutOff()
    engine.send({ type: "switchBypassOverride", on: true })
    const limited = engine.snapshot()
    expect(limited.bypassMaxOpening).toBe(25)
    expect(limited.status).not.toContain(BLOCK)
    // The steam of a quarter open valve, from the feedwater of that flow
    const flow = bypassFlow(0.25, limited.steamPressure)
    const takes =
      (flow *
        (atPressure(limited.steamPressure).steamEnthalpy -
          tabledFeedwaterEnthalpy(limited.feedwaterTemperature))) /
      1000
    expect(limited.bypassLimit).toBeCloseTo((takes / FULL_POWER_MW) * 100, 9)
    expect(limited.bypassRoom).toBeCloseTo(limited.bypassLimit - limited.steamGeneratorHeat, 9)
  })

  it("has room below zero while shut off with heat arriving, and takes over again short of 78.6 bar", () => {
    const engine = createEngine("power-10")
    // A setpoint far below takes more steam than the reactor makes, until the coolant is too cold
    engine.send({ type: "setBypassSetpoint", bar: 60 })
    let steps = 0
    while (engine.snapshot().bypassMaxOpening === 100 && steps++ < 600) run(engine, 1)
    const shut = engine.snapshot()
    expect(shut.bypassLimit).toBe(0)
    expect(shut.bypassRoom).toBeLessThan(0)

    engine.send({ type: "setBypassSetpoint", bar: 76.3 })
    let peak = 0
    for (let second = 0; second < 1800; second++) {
      run(engine, 1)
      peak = Math.max(peak, engine.snapshot().steamPressure)
    }
    expect(engine.snapshot().bypassMaxOpening).toBe(100)
    expect(engine.snapshot().bypassOpening).toBeGreaterThan(0)
    expect(peak).toBeLessThan(78.6)
    expect(engine.snapshot().steamPressure).toBeCloseTo(76.3, 0)
  })

  it("shuts off when opened far by hand at 10 %, and stays shut once the coolant is warm again", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "setBypassOpening", percent: 60 })
    let shut: number | null = null
    let reopened = false
    for (let second = 1; second <= 3600; second++) {
      run(engine, 1)
      const now = engine.snapshot()
      if (now.bypassMaxOpening === 0) shut ??= second
      // Past the 5 s the valve takes to close
      if (shut !== null && second > shut + 5) reopened ||= now.bypassOpening > 0
    }
    const now = engine.snapshot()
    // Measured: 34 s after the valve is opened
    expect(shut).toBeLessThan(120)
    expect(reopened).toBe(false)
    expect(now.coolantAverage).toBeGreaterThan(290.4)
    expect(now).toMatchObject({ bypassMaxOpening: 100, bypassDemand: 0, bypassOpening: 0, scram: null })
    // The steam has only the relief valves left
    expect(now.steamReliefValveOpening).toBeGreaterThan(0)
    expect(now.log.filter(({ kind }) => kind === "alarm").map(({ text }) => text)).toEqual([
      // The colder coolant shrinks before the valve is shut
      "Alarm: Pressurizer pressure low",
      "Alarm: Steam relief valve open",
    ])
  })

  it("takes the selector, and works on the difference from the reference temperature", () => {
    const engine = createEngine("hot-standby")
    const { coolantAverage, referenceTemperature, bypassSignal } = engine.snapshot()
    expect(bypassSignal).toBe("pressure")

    expect(engine.send({ type: "setBypassSignal", signal: "temperature" })).toEqual({ ok: true })
    run(engine, 10)
    const after = engine.snapshot()
    expect(after).toMatchObject({ bypassSignal: "temperature", turbineTripped: true })
    expect(after.log.map(({ text }) => text)).toContain("Bypass valve on temperature")
    // Turbine tripped: 3.2 % per K above the no-load temperature, without a dead band
    expect(referenceTemperature).toBeCloseTo(291.7, 9)
    expect(coolantAverage).toBeGreaterThan(referenceTemperature)
    expect(after.bypassOpening).toBeCloseTo(3.2 * (after.coolantAverage - after.referenceTemperature), 1)

    // A reset turbine counts as not tripped: the dead band of the load rejection shuts the valve
    engine.send({ type: "resetTurbine" })
    run(engine, 10)
    expect(engine.snapshot()).toMatchObject({ turbineTripped: false, bypassOpening: 0 })

    engine.send({ type: "loadPreset", preset: "hot-standby" })
    expect(engine.snapshot().bypassSignal).toBe("pressure")
  })
})

/**
 * The long whole-plant runs of src/engine/steamGenerator.test.ts, here because coverage more than doubles their time.
 */
import { steadyIodineXenon } from "../../../src/engine/core/xenon.ts"
import { describe, expect, it } from "vitest"
import { createEngine } from "../../../src/engine/engine.ts"
import type { Engine, Snapshot } from "../../../src/engine/engine.ts"
import { feedwaterTemperature } from "../../../src/engine/feedwater.ts"
import { FEEDWATER_VALVE_FLOW } from "../../../src/engine/feedwaterValve.ts"
import { saturationPressure } from "../../../src/engine/water/index.ts"

function run(engine: Engine, seconds: number) {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

const pumps = (engine: Engine, on: boolean) => {
  for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchPump", pump, on })
}

// Cold shutdown with the pumps running and residual heat removal off
function heatingUp() {
  const engine = createEngine()
  pumps(engine, true)
  engine.send({ type: "switchResidualHeatRemoval", on: false })
  return engine
}

const balance = ({ energy }: Snapshot) => energy.added - energy.removed - energy.stored

describe("hot presets", () => {
  // More flow gives warmer feedwater, which takes less heat: a loop through the pressure that must not swing
  it("settles on a lower setpoint without hunting, the feedwater following the flow", () => {
    const engine = createEngine("power-10")
    // With the xenon of the power it settles at on the lower setpoint, so that xenon stands still once it is there
    engine.send({ type: "loadPreset", preset: "power-10", iodineXenon: steadyIodineXenon(0.1256) })
    run(engine, 60)
    engine.send({ type: "setBypassSetpoint", bar: 74 })
    // The valve set once to the steam flow of the lower setpoint, about 199 kg/s: more fills the steam generators to the trip, less drains them to the scram
    engine.send({ type: "setFeedwaterValveMode", mode: "manual" })
    const { feedwaterValveOpening, feedPumpFlow } = engine.snapshot()
    const percent = feedwaterValveOpening + ((199.24 - feedPumpFlow) / FEEDWATER_VALVE_FLOW) * 100
    engine.send({ type: "setFeedwaterValveOpening", percent: Math.round(percent * 10) / 10 })
    let last = engine.snapshot().steamPressure
    let direction = -1
    let turns = 0
    for (let i = 0; i < 36_000; i++) {
      engine.step()
      const { steamPressure } = engine.snapshot()
      // Turns of the pressure, leaving out what is below a mbar
      if ((steamPressure - last) * direction < -0.001) {
        direction = -direction
        turns += 1
      }
      if (Math.abs(steamPressure - last) > 0.001) last = steamPressure
    }
    // Down to the setpoint, once past it and back
    expect(turns).toBeLessThanOrEqual(2)
    expect(engine.snapshot().scram).toBeNull()
    const { steamPressure, steamFlow, feedwaterTemperature: temperature } = engine.snapshot()
    expect(steamPressure).toBeCloseTo(74, 2)
    expect(temperature).toBeCloseTo(feedwaterTemperature(steamFlow), 3)
  })
})

describe("steam generator", () => {
  it("warms with the loop, its pressure rising and no steam leaving", () => {
    const engine = heatingUp()
    const early = run(engine, 3 * 3600)
    const later = run(engine, 3 * 3600)
    expect(later.steamPressure).toBeGreaterThan(early.steamPressure)
    expect(later.steamPressure).toBeCloseTo(saturationPressure(later.coolantAverage), 0)
    expect(later.steamFlow).toBe(0)
    // Heat goes into its water
    expect(later.heat.steamGenerator).toBeGreaterThan(3)
  })

  it("gives heat back to a cooled loop and stops steaming, counting it all", () => {
    const engine = heatingUp()
    run(engine, 4 * 3600)
    engine.send({ type: "switchResidualHeatRemoval", on: true })
    const snapshot = run(engine, 1800)
    expect(snapshot.heat.steamGenerator).toBeLessThan(0)
    expect(snapshot.steamFlow).toBe(0)
    expect(balance(snapshot)).toBeCloseTo(0, 2)
  })
})

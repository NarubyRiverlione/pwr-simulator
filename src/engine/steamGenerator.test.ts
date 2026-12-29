import { steadyIodineXenon } from "./core/xenon.ts"
import { describe, expect, it } from "vitest"
import { bypassFlow } from "./bypass.ts"
import { createEngine } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
import { atPressure } from "./saturation.ts"
import { feedwaterEnthalpy, feedwaterTemperature, steamFlowFor } from "./feedwater.ts"
import { FEEDWATER_VALVE_FLOW } from "./feedwaterValve.ts"
import { createSteamGenerator, feedwaterAdmitted, levelAt, programmedLevelAt } from "./steamGenerator.ts"
import { saturationPressure } from "./water/index.ts"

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

// Feedwater by the main path that replaces this steam flow, as warm as the curve gives
const replacing = (flow: number) => ({ flow, enthalpy: feedwaterEnthalpy(flow) })

const balance = ({ energy }: Snapshot) => energy.added - energy.removed - energy.stored

// The water and steam balance: what was fed less what steamed off is what is held more
const water = ({ steamWater }: Snapshot, { steamWater: start }: Snapshot) =>
  steamWater.fed - steamWater.steamed - (steamWater.held - start.held)

describe("steam pressure", () => {
  // Heat and steam flow apart by 1 % of full load, 34.25 MW
  it.each([
    ["heat without steam", 34.25, 0, 1],
    ["steam without heat", 0, 1, -1],
  ])("moves by about 0.026 bar/s at 76 bar for %s", (_, heat, part, sign) => {
    const { steamEnthalpy } = atPressure(76)
    // The steam that carries the 34.25 MW away, from the feedwater of its own flow
    const steam = part * steamFlowFor(34.25, steamEnthalpy)
    // At rest at the load of that steam
    const generator = createSteamGenerator(atPressure(76).temperature, steam)
    const start = generator.pressure()
    for (let i = 0; i < 100; i++) generator.step(heat, steam, 0.1, replacing(steam))
    expect((sign * (generator.pressure() - start)) / 10).toBeCloseTo(0.026, 3)
  })

  it("gives no invalid numbers with the bypass fully open, however much heat arrives", () => {
    const generator = createSteamGenerator(atPressure(76.3).temperature, 0)
    for (let i = 0; i < 6000; i++) {
      const pressure = generator.pressure()
      const steam = bypassFlow(1, pressure)
      generator.step(2000, steam, 0.1, replacing(steam))
    }
    const { steamPressure, steamFlow, steamWater } = generator.readout()
    for (const value of [steamPressure, steamFlow, steamWater.held]) expect(Number.isFinite(value)).toBe(true)
    expect(steamPressure).toBeGreaterThan(86)
  })
})

describe("hot presets", () => {
  it.each(["hot-standby", "critical", "power-1", "power-10"] as const)(
    "%s holds 76.3 bar for an hour",
    (preset) => {
      const engine = createEngine(preset)
      const start = engine.snapshot()
      let most = 0
      let level = 0
      for (let i = 0; i < 36_000; i++) {
        engine.step()
        if (i % 600 !== 0) continue
        const now = engine.snapshot()
        most = Math.max(most, Math.abs(now.steamPressure - 76.3))
        level = Math.max(level, Math.abs(now.steamGeneratorLevel - start.steamGeneratorLevel))
      }
      const later = engine.snapshot()
      expect(most).toBeLessThan(0.01)
      // Untouched: the flows of the preset are in balance
      expect(level).toBeLessThan(2)
      expect(later.steamPressure).toBeCloseTo(76.3, 2)
      expect(later.bypassOpening).toBeCloseTo(start.bypassOpening, 1)
      expect(water(later, start)).toBeCloseTo(0, 3)
      expect(balance(later)).toBeCloseTo(0, 1)
      // At critical the core's trace of heat grows, which moves this by less than 0.1 K
      expect(later.feedwaterTemperature).toBeCloseTo(start.feedwaterTemperature, 0)
    },
  )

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

  it("gives the heat, the limit of the bypass and the room between them in % of full power", () => {
    const snapshot = createEngine("power-10").snapshot()
    // 355 MW of the 3411; 760 kg/s from its feedwater of 182 °C to steam at 76.3 bar is 44.3 %
    expect(snapshot.steamGeneratorHeat).toBeCloseTo((355.1 / 3411) * 100, 1)
    expect(snapshot.bypassLimit).toBeCloseTo(44.3, 1)
    expect(snapshot.bypassRoom).toBeCloseTo(snapshot.bypassLimit - snapshot.steamGeneratorHeat, 9)
    // Open for the flow it passes, of 760 kg/s; the limit goes with the warmer feedwater of a fully open valve
    expect(snapshot.bypassOpening).toBeCloseTo((snapshot.steamFlow / 760) * 100, 1)
    expect(snapshot.bypassSetpoint).toBe(76.3)
  })
})

describe("steam generator", () => {
  it("is cold with the loop in cold shutdown, and gives no steam", () => {
    const snapshot = run(createEngine(), 600)
    expect(snapshot.steamPressure).toBeCloseTo(saturationPressure(50), 2)
    expect(snapshot.steamFlow).toBe(0)
    expect(snapshot.heat.steamGenerator).toBeCloseTo(0, 3)
  })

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

  it.each(["hot-standby", "critical"] as const)("holds %s by steaming off the pump heat", (preset) => {
    const engine = createEngine(preset)
    const start = engine.snapshot()
    // The start-up flow follows the steam, as the core's trace of heat at critical asks a little more than at the start
    let snapshot = start
    for (let second = 0; second < 3600; second++) {
      engine.send({ type: "setStartUpFeedFlow", flow: snapshot.steamFlow })
      snapshot = run(engine, 1)
    }
    // The core's trace of heat at critical warms the plant by less than a thousandth of a degree
    expect(snapshot.coolantAverage).toBeCloseTo(start.coolantAverage, preset === "critical" ? 3 : 6)
    // 291.7 °C of the water at 76.3 bar, and 14 MW over 150 MW/K
    expect(snapshot.coolantAverage).toBeCloseTo(291.8, 1)
    expect(snapshot.pressure).toBeCloseTo(155, 3)
    expect(snapshot.steamPressure).toBeCloseTo(76.3, 2)
    expect(snapshot.heat.pumps).toBe(14)
    // With it what the core gives: nothing to speak of in hot standby, some tens of kW at critical
    const { core } = snapshot.heat
    expect(snapshot.heat.steamGenerator).toBeCloseTo(14 + core, 2)
    // 14 MW over the 2.72 MJ/kg from the 12 °C water of the start-up feed pump to steam
    expect(snapshot.steamFlow).toBeCloseTo(5.16, 1)
    expect(snapshot.feedwaterTemperature).toBeCloseTo(105, 3)
    // The pump heat leaves with the steam, the heaters' with the pressurizer heat loss
    // The core's share grew to its value now, so it lies between none and that for the whole hour
    expect(snapshot.energy.removed).toBeGreaterThan((14 + 0.2277) * 3600 - 0.5)
    expect(snapshot.energy.removed).toBeLessThan((14 + 0.2277 + core) * 3600 + 0.5)
    expect(balance(snapshot)).toBeCloseTo(0, 2)
  })

  it("passes less heat at natural circulation, so the coolant stands further above the water", () => {
    const engine = createEngine("hot-standby")
    const water = run(engine, 1).steamPressure
    pumps(engine, false)
    const snapshot = run(engine, 1800)
    expect(snapshot.steamPressure).toBeLessThanOrEqual(water + 0.1)
    // No pump heat is left to pass on, so steaming stops
    expect(snapshot.steamFlow).toBeCloseTo(0, 1)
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

describe("steam generator level", () => {
  it("has a programmed level from 33 % without load to 44 % at 20 % load and more", () => {
    expect([0, 0.1, 0.2, 1, 1.2, -0.1].map(programmedLevelAt)).toEqual([33, 38.5, 44, 44, 44, 33])
  })

  it("is the programmed level with a percent for each 0.5 t above the mass at the load, from 0 to 100 %", () => {
    expect(levelAt(55, 0)).toBe(33)
    expect(levelAt(45, 1)).toBe(44)
    expect(levelAt(55.5, 0)).toBe(34)
    expect(levelAt(38, 0)).toBe(0)
    expect(levelAt(100, 0)).toBe(100)
  })

  it("swells by about 7.5 % from 0 to 10 % load, before any water is added", () => {
    expect(levelAt(55, 0.1) - levelAt(55, 0)).toBeCloseTo(7.5, 9)
  })

  it("shrinks from 44 to about 27 % on a scram from 30 % load", () => {
    const mass = 55 - 0.3 * 10
    expect(levelAt(mass, 0.3)).toBe(44)
    expect(levelAt(mass, 0)).toBe(27)
  })

  it("swells with the steam taken, lagged by 10 s, though the water only falls", () => {
    const generator = createSteamGenerator(atPressure(76.3).temperature)
    const water = generator.water()
    expect(generator.level()).toBeCloseTo(33, 6)
    for (let i = 0; i < 100; i++) generator.step(0, 190.8, 0.1)
    const { steamGeneratorLevel, programmedLevel } = generator.readout()
    // 63 % of the way to 10 % load after one time constant
    expect(programmedLevel).toBeCloseTo(33 + 0.632 * 5.5, 1)
    expect(generator.water()).toBeLessThan(water)
    expect(steamGeneratorLevel).toBeGreaterThan(36)
  })

  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10", "power-100"] as const)(
    "starts %s with the level on its program and no warning",
    (preset) => {
      const { steamGeneratorLevel, programmedLevel, alarms } = createEngine(preset).snapshot()
      expect(steamGeneratorLevel).toBeCloseTo(programmedLevel, 6)
      expect(alarms).toEqual([])
    },
  )

  // Not 100 %: the bypass cannot take that much, and the water runs out
  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10"] as const)(
    "keeps %s on its program",
    (preset) => {
      const { steamGeneratorLevel, programmedLevel } = run(createEngine(preset), 600)
      expect(steamGeneratorLevel).toBeCloseTo(programmedLevel, 1)
    },
  )

  it("takes no feedwater at 100 %", () => {
    expect(feedwaterAdmitted(50, 99.9)).toBe(50)
    expect(feedwaterAdmitted(50, 100)).toBe(0)
    expect(feedwaterAdmitted(-5, 50)).toBe(0)
  })
})

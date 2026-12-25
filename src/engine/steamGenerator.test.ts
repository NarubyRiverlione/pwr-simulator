import { describe, expect, it } from "vitest"
import { bypassFlow } from "./bypass.ts"
import { createEngine } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
import { atPressure } from "./saturation.ts"
import { createSteamGenerator, FEEDWATER_ENTHALPY } from "./steamGenerator.ts"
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
    const generator = createSteamGenerator(atPressure(76).temperature, 0)
    const { steamEnthalpy } = atPressure(76)
    const steam = (part * 34_250) / (steamEnthalpy - FEEDWATER_ENTHALPY)
    const start = generator.pressure()
    for (let i = 0; i < 100; i++) generator.step(heat, steam, 0.1)
    expect((sign * (generator.pressure() - start)) / 10).toBeCloseTo(0.026, 3)
  })

  it("gives no invalid numbers with the bypass fully open, however much heat arrives", () => {
    const generator = createSteamGenerator(atPressure(76.3).temperature, 0)
    for (let i = 0; i < 6000; i++) {
      const pressure = generator.pressure()
      generator.step(2000, bypassFlow(1, pressure), 0.1)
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
      for (let i = 0; i < 36_000; i++) {
        engine.step()
        if (i % 600 === 0) most = Math.max(most, Math.abs(engine.snapshot().steamPressure - 76.3))
      }
      const later = engine.snapshot()
      expect(most).toBeLessThan(0.01)
      expect(later.steamPressure).toBeCloseTo(76.3, 2)
      expect(later.bypassOpening).toBeCloseTo(start.bypassOpening, 1)
      expect(water(later, start)).toBeCloseTo(0, 3)
      expect(balance(later)).toBeCloseTo(0, 1)
    },
  )

  it("gives the heat, the limit of the bypass and the room between them in % of full power", () => {
    const snapshot = createEngine("power-10").snapshot()
    // 355 MW of the 3411; 760 kg/s from feedwater to steam at 76.3 bar is 39.8 %
    expect(snapshot.steamGeneratorHeat).toBeCloseTo((355.1 / 3411) * 100, 1)
    expect(snapshot.bypassLimit).toBeCloseTo(39.8, 1)
    expect(snapshot.bypassRoom).toBeCloseTo(snapshot.bypassLimit - snapshot.steamGeneratorHeat, 9)
    expect(snapshot.bypassOpening).toBeCloseTo((snapshot.steamGeneratorHeat / snapshot.bypassLimit) * 100, 1)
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
    const snapshot = run(engine, 3600)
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
    // 14 MW over the 1.78 MJ/kg from feedwater to steam
    expect(snapshot.steamFlow).toBeCloseTo(7.83, 1)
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

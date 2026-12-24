import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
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
    expect(snapshot.coolantAverage).toBeCloseTo(291.5, 1)
    expect(snapshot.pressure).toBeCloseTo(155, 3)
    // Just below the no-load pressure of 76 bar, as 14 MW of pump heat arrives
    expect(snapshot.steamPressure).toBeCloseTo(75.975, 2)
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

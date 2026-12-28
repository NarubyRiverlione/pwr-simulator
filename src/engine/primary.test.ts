import { feedwaterEnthalpy } from "./feedwater.ts"
import { describe, expect, it } from "vitest"
import { runHolding } from "../../sim/operators.ts"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { PRESETS } from "./presets.ts"
import { pressureSetpoint } from "./pressureControl.ts"
import { createPrimaryLoop } from "./primary.ts"
import { COLD_BLOCK } from "./rods/drive.ts"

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

describe("pumps and flow", () => {
  it("adds a quarter of the flow and 3.5 MW for each pump", () => {
    const engine = createEngine()
    expect(engine.snapshot().flow).toBeCloseTo(4, 6)
    for (const [pump, flow] of [25, 50, 75, 100].entries()) {
      engine.send({ type: "switchPump", pump, on: true })
      const snapshot = run(engine, 200)
      expect(snapshot.flow).toBeCloseTo(flow, 3)
      expect(snapshot.heat.pumps).toBeCloseTo(3.5 * (pump + 1), 9)
    }
  })

  it("is at half flow about 10 s after a trip and ends at natural circulation", () => {
    const engine = createEngine("hot-standby")
    pumps(engine, false)
    expect(run(engine, 10).flow).toBeCloseTo(50, 0)
    expect(run(engine, 300).flow).toBeCloseTo(4, 3)
  })

  it("counts pump heat, heaters and heat loss in the energy totals", () => {
    const { energy, heaters, steamWater } = run(heatingUp(), 3600)
    // 14 MW of pump heat and a few hundred kW of heaters, against the heat loss
    expect(energy.added).toBeGreaterThan(14 * 3600 + 700)
    expect(energy.added).toBeLessThan(14 * 3600 + 1500)
    expect(heaters).toBeGreaterThan(0)
    // Less what the feedwater brings in as it makes up for the water that turns to steam
    const brought = (steamWater.fed * feedwaterEnthalpy(0)) / 1000
    expect(energy.removed + brought).toBeCloseTo(0.2277 * 3600, 0)
    expect(energy.added - energy.removed).toBeCloseTo(energy.stored, 3)
  })

  it("heats the loop with its metal on pump heat, the fuel following", () => {
    const snapshot = run(heatingUp(), 3600)
    // 50 GJ into about 2.8 GJ/K, the steam generator's water included
    expect(snapshot.coolantAverage).toBeGreaterThan(64)
    expect(snapshot.coolantAverage).toBeLessThan(72)
    expect(snapshot.hotLeg).toBeCloseTo(snapshot.coolantAverage, 0)
    expect(snapshot.fuel).toBeCloseTo(snapshot.coolantAverage, 0)
    expect(snapshot.fuel).toBeLessThan(snapshot.coolantAverage)
  })

  it("keeps running into the hot range as the pressure follows", () => {
    // At rest at 200 °C on pump heat; the golden scenario heat-up covers the way there from cold
    const loop = createPrimaryLoop({
      ...PRESETS["cold-shutdown"],
      coolantAverage: 200,
      hotLeg: 200,
      coldLeg: 200,
      fuel: 200,
      pressure: pressureSetpoint(200),
      pumps: [true, true, true, true],
      residualHeatRemoval: false,
    })
    // 2 h of plant time, with no heat from the core
    for (let i = 0; i < 2 * 3600 * 10; i++) loop.step(0.1, 0)
    const readout = loop.readout()
    expect(readout.coolantAverage).toBeGreaterThan(224)
    expect(Number.isFinite(readout.hotLeg)).toBe(true)
    // bar; it lags a little behind a rising setpoint
    expect(Math.abs(readout.pressure - readout.pressureSetpoint)).toBeLessThan(2)
  })

  it("refuses a start below 25 bar", () => {
    const at = (pressure: number) => createPrimaryLoop({ ...PRESETS["cold-shutdown"], pressure })
    const low = at(24.9)
    expect(low.switchPump(0, true)).toBe("Pump 1 start refused: pressure below 25 bar")
    expect(low.readout().pumps).toEqual([false, false, false, false])
    expect(at(25).switchPump(0, true)).toBeNull()
    // A running pump may be stopped at any pressure
    expect(low.switchPump(0, false)).toBeNull()
  })

  it("refuses a pump that does not exist and changes nothing", () => {
    const engine = createEngine()
    const { status: _, ...before } = engine.snapshot()
    expect(engine.send({ type: "switchPump", pump: 4, on: true })).toMatchObject({ ok: false })
    expect(engine.snapshot()).toMatchObject({ ...before })
    expect(engine.snapshot().status).toContain("No reactor coolant pump 5")
  })

  it("logs only a change of state", () => {
    const engine = createEngine()
    engine.send({ type: "switchPump", pump: 0, on: true })
    engine.send({ type: "switchPump", pump: 0, on: true })
    engine.send({ type: "switchPump", pump: 0, on: false })
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    expect(engine.snapshot().log.map((entry) => entry.text)).toEqual([
      "Started reactor coolant pump 1",
      "Stopped reactor coolant pump 1",
      "Residual heat removal off",
    ])
  })
})

describe("residual heat removal", () => {
  it("holds 50 °C against the heat of the pumps", () => {
    const engine = createEngine()
    pumps(engine, true)
    const snapshot = run(engine, 3 * 3600)
    expect(snapshot.coolantAverage).toBeCloseTo(50, 1)
    expect(snapshot.heat.residualHeatRemoval).toBeCloseTo(14, 1)
    expect(snapshot.energy.added - snapshot.energy.removed).toBeCloseTo(snapshot.energy.stored, 3)
  })

  it.each([true, false])("cools a warm loop with at most 30 MW, pumps running: %s", (running) => {
    const engine = heatingUp()
    run(engine, 3600)
    if (!running) pumps(engine, false)
    engine.send({ type: "switchResidualHeatRemoval", on: true })
    expect(run(engine, 60).heat.residualHeatRemoval).toBe(30)
    const snapshot = run(engine, 4 * 3600)
    expect(snapshot.coolantAverage).toBeCloseTo(50, 0)
    expect(snapshot.hotLeg).toBeCloseTo(50, 0)
  })

  it("sends a change of temperature round the loop in seconds", () => {
    const engine = heatingUp()
    const before = run(engine, 3600)
    engine.send({ type: "switchResidualHeatRemoval", on: true })
    const soon = run(engine, 2)
    const later = run(engine, 30)
    // The cold leg answers first; the hot leg has caught up within half a minute
    expect(soon.hotLeg - soon.coldLeg).toBeGreaterThan(before.hotLeg - before.coldLeg)
    expect(later.hotLeg).toBeLessThan(before.hotLeg)
  })

  it.each([
    ["hot-standby", "pressure not below 30 bar"],
    ["critical", "pressure not below 30 bar"],
  ] as const)("is refused and lamps blocked in %s", (preset, reason) => {
    const engine = createEngine(preset)
    expect(engine.snapshot().residualHeatRemovalBlocked).toBe(true)
    const result = engine.send({ type: "switchResidualHeatRemoval", on: true })
    expect(result).toEqual({ ok: false, reason: `Residual heat removal refused: ${reason}` })
    expect(engine.snapshot()).toMatchObject({
      residualHeatRemoval: false,
    })
    expect(engine.snapshot().status).toContain(`Residual heat removal refused: ${reason}`)
  })

  it("clears the reason with the next accepted switching or preset", () => {
    const engine = createEngine("hot-standby")
    const refused = () => engine.snapshot().status.some((reason) => reason.startsWith("Residual"))
    engine.send({ type: "switchResidualHeatRemoval", on: true })
    engine.send({ type: "setSpeed", speed: 10 })
    expect(refused()).toBe(true)
    engine.send({ type: "switchPump", pump: 0, on: false })
    expect(refused()).toBe(false)
    engine.send({ type: "switchResidualHeatRemoval", on: true })
    engine.send({ type: "loadPreset", preset: "cold-shutdown" })
    expect(refused()).toBe(false)
    expect(engine.snapshot().residualHeatRemovalBlocked).toBe(false)
  })
})

describe("rod withdrawal block", () => {
  it("follows the live coolant temperature and lifts once pump heat has warmed it", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "selectRods", selection: "SA" })
    // The bypass cools the coolant; without the override it would shut itself off before the block comes on
    engine.send({ type: "switchBypassOverride", on: true })
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "setBypassOpening", percent: 25 })
    expect(runHolding(engine, 36).coolantAverage).toBeLessThan(288)
    expect(engine.send({ type: "moveRods", direction: "out" })).toEqual({ ok: false, reason: COLD_BLOCK })
    expect(engine.snapshot().status).toContain(COLD_BLOCK)
    // Pump heat alone warms it again
    engine.send({ type: "setBypassOpening", percent: 0 })
    expect(runHolding(engine, 200).coolantAverage).toBeGreaterThan(288)
    expect(engine.send({ type: "moveRods", direction: "out" })).toEqual({ ok: true })
    expect(engine.snapshot().status).not.toContain(COLD_BLOCK)
  })
})

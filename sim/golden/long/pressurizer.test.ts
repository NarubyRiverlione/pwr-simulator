/**
 * The long whole-plant runs of src/engine/pressurizer.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { resetColdStart, runHolding } from "../../operators.ts"
import { createEngine } from "../../../src/engine/engine.ts"
import type { Engine } from "../../../src/engine/engine.ts"

describe("pressurizer in the plant", () => {
  const heatUp = (engine: Engine) => {
    resetColdStart(engine)
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchPump", pump, on: true })
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchCoolingWaterPump", pump, on: true })
    for (const pump of [0, 1, 2]) engine.send({ type: "switchVacuumPump", pump, position: "on" })
    engine.send({ type: "switchCondensatePump", pump: 0, on: true })
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    engine.send({ type: "switchIsolationValves", open: true })
    engine.send({ type: "switchLubeOilPump", position: "on" })
    // The jacking oil pump once the lube oil is up to pressure
    for (let step = 0; step < 20; step++) engine.step()
    engine.send({ type: "switchJackingOilPump", on: true })
    // The gear once the oil is up to pressure
    for (let step = 0; step < 50; step++) engine.step()
    engine.send({ type: "switchTurningGear", on: true })
  }

  it("follows the programme through a heat-up without lifting a valve", () => {
    const engine = createEngine()
    heatUp(engine)
    for (let half = 0; half < 30; half++) {
      const snapshot = runHolding(engine, 1800)
      // The glands are sealed once there is steam for it
      if (snapshot.steamPressure >= 8) engine.send({ type: "switchGlandSteam", open: true })
      expect(Math.abs(snapshot.pressure - snapshot.pressureSetpoint)).toBeLessThan(3)
      expect(snapshot.alarms).toEqual([])
    }
    expect(engine.snapshot().pressureSetpoint).toBe(155)
    expect(engine.snapshot().pressure).toBeCloseTo(155, 0)
  }, 120_000)
})

import { describe, expect, it } from "vitest"
import { createEngine } from "../../../src/engine/engine.ts"
import type { Engine } from "../../../src/engine/engine.ts"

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
})

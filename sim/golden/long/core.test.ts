/**
 * The long whole-plant runs of src/engine/core/core.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { runHolding } from "../../operators.ts"
import { createEngine, STEP_SECONDS } from "../../../src/engine/engine.ts"
import type { Engine } from "../../../src/engine/engine.ts"
import type { RodSelection } from "../../../src/engine/rods/drive.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) engine.step()
  return engine.snapshot()
}

// Holds the lever on a selection for some seconds
function pull(engine: Engine, selection: RodSelection, seconds: number, direction: "in" | "out" = "out") {
  engine.send({ type: "selectRods", selection })
  engine.send({ type: "moveRods", direction })
  run(engine, seconds)
  engine.send({ type: "releaseRods" })
  return engine.snapshot()
}

describe("core power", () => {
  // Pulls the sequence for a while and lets the plant settle, with the level of the steam generators held
  function settle(engine: Engine, seconds: number) {
    pull(engine, "sequence", seconds)
    return runHolding(engine, 3000)
  }

  it("heats the fuel, is counted in the energy balance, and settles where the rods put it", () => {
    const engine = createEngine("critical")
    const low = settle(engine, 6)
    expect(low.scram).toBeNull()
    expect(low.power).toBeGreaterThan(1)
    expect(low.period).toBeNull()
    expect(Math.abs(low.reactivity)).toBeLessThan(1)
    // Decay heat has not built up to its share yet, so the fuel receives less than the neutron level says
    expect(low.heat.core).toBeCloseTo(34.11 * (0.93708 * low.power + low.decayHeat), 1)
    expect(low.decayHeat).toBeGreaterThan(0)
    expect(low.heat.core).toBeLessThan(34.11 * low.power)
    expect(low.fuel).toBeGreaterThan(low.coolantAverage + 4 * low.power)
    const { added, removed, stored } = low.energy
    expect(added - removed - stored).toBeCloseTo(0, -1)
    const high = settle(engine, 3)
    expect(high.power).toBeGreaterThan(low.power + 1)
    expect(Math.abs(high.reactivity)).toBeLessThan(1)
  })
})

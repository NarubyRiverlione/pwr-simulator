import { describe, expect, it } from "vitest"
import { raise } from "../../sim/operators.ts"
import { electricalOutput } from "./electricalOutput.ts"
import { createEngine } from "./engine.ts"

const onGrid = { heat: 1000, steamFlow: 500, power: 30, scrammed: false }

describe("electrical output estimate", () => {
  it("is a share of the heat, from exactly 15 % power", () => {
    expect(electricalOutput(onGrid)).toBeCloseTo(350)
    expect(electricalOutput({ ...onGrid, power: 15 })).toBeCloseTo(350)
  })

  it.each([
    ["below 15 % power", { power: 14.999 }],
    ["with a scram latched", { scrammed: true }],
    ["with no steam flow", { steamFlow: 0 }],
    ["with heat flowing back", { heat: -5 }],
  ])("is 0 %s", (_, change) => {
    expect(electricalOutput({ ...onGrid, ...change })).toBe(0)
  })

  it("is 0 in the engine while the loop warms and gives no steam", () => {
    const engine = createEngine()
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchPump", pump, on: true })
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    for (let step = 0; step < 36_000; step++) engine.step()
    const snapshot = engine.snapshot()
    expect(snapshot.heat.steamGenerator).toBeGreaterThan(1)
    expect(snapshot.steamFlow).toBe(0)
    expect(snapshot.electricalOutput).toBe(0)
  })

  it("comes on at 15 % power, reads about 1200 MWe at full power and 0 after a scram", () => {
    const engine = createEngine("critical")
    let below = 0
    let snapshot = engine.snapshot()
    // An hour of plant time, the operator acting each second
    for (let second = 0; second < 3600; second++) {
      raise(snapshot, engine.send)
      for (let step = 0; step < 10; step++) engine.step()
      snapshot = engine.snapshot()
      if (snapshot.power < 15) {
        expect(snapshot.electricalOutput).toBe(0)
        if (snapshot.power > 5 && snapshot.steamFlow > 0) below++
      } else expect(snapshot.electricalOutput).toBeGreaterThan(0)
    }
    expect(below).toBeGreaterThan(0)
    // About 1200: after an hour the decay heat is still building up, so a little of the full 3425 MW is missing
    expect(snapshot.electricalOutput).toBeGreaterThan(1150)
    expect(snapshot.electricalOutput).toBeLessThan(1210)

    engine.send({ type: "scram" })
    expect(engine.snapshot().electricalOutput).toBe(0)
    for (let step = 0; step < 600; step++) engine.step()
    const shut = engine.snapshot()
    expect(shut.steamFlow).toBeGreaterThan(0)
    expect(shut.electricalOutput).toBe(0)
  })
})

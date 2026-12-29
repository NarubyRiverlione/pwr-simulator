import { describe, expect, it } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Engine } from "../engine/index.ts"
import { controlSteps, predictCritical } from "./plot.ts"
import type { PlotPoint } from "./plot.ts"

const points = (...taken: [number, number][]): PlotPoint[] => taken.map(([x, count]) => ({ x, count }))

describe("predicted critical", () => {
  it("is where the line through the last two points reaches zero", () => {
    // 1/M 1, 0.5 and 0.4: the line through the last two falls 0.1 in 100 steps
    expect(predictCritical("rods", points([0, 10], [200, 20], [300, 25]))).toBeCloseTo(700)
    expect(predictCritical("boron", points([800, 10], [700, 20]))).toBeCloseTo(600)
  })

  it.each([
    ["rods", points()],
    ["rods", points([0, 10])],
    ["rods", points([0, 10], [100, 10])],
    ["rods", points([0, 10], [100, 9])],
    ["rods", points([0, 10], [0, 20])],
    ["rods", points([0, 10], [0, 10])],
    ["boron", points([800, 10], [700, 9])],
  ] as const)("is nothing without a line that reaches zero %#", (axis, taken) => {
    expect(predictCritical(axis, taken)).toBeNull()
  })
})

// Seconds of plant time
function run(engine: Engine, seconds: number) {
  for (let step = 0; step < seconds * 10; step += 1) engine.step()
}

// Withdraws by the selection until the control banks are this many steps out, or the core is critical
function withdraw(engine: Engine, steps: number) {
  engine.send({ type: "moveRods", direction: "out" })
  let now = engine.snapshot()
  while (controlSteps(now.rods) < steps && now.reactivity < 0) {
    engine.step()
    now = engine.snapshot()
  }
  engine.send({ type: "releaseRods" })
}

describe("approach by rods from hot standby", () => {
  it("is predicted within 20 steps of critical, near 500 summed steps", () => {
    const engine = createEngine("hot-standby")
    expect(engine.snapshot().boron).toBeCloseTo(825, 0)
    for (const bank of ["SA", "SB", "SC", "SD", "SE"] as const) {
      engine.send({ type: "selectRods", selection: bank })
      engine.send({ type: "moveRods", direction: "out" })
      run(engine, 240)
      engine.send({ type: "releaseRods" })
    }
    engine.send({ type: "selectRods", selection: "sequence" })

    const taken: PlotPoint[] = []
    for (let target = 0; target <= 450; target += 50) {
      withdraw(engine, target)
      run(engine, 600)
      const now = engine.snapshot()
      taken.push({ x: controlSteps(now.rods), count: now.countRate })
    }
    const predicted = predictCritical("rods", taken) as number
    // Early points say too late
    expect(predictCritical("rods", taken.slice(0, 5)) as number).toBeGreaterThan(predicted + 100)

    withdraw(engine, Number.POSITIVE_INFINITY)
    const critical = controlSteps(engine.snapshot().rods)
    expect(critical).toBeGreaterThan(480)
    expect(critical).toBeLessThan(520)
    expect(Math.abs(predicted - critical)).toBeLessThan(20)
    expect(engine.snapshot().scram).toBeNull()
  })
})

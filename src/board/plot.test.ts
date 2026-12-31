import { describe, expect, it } from "vitest"
import { predictCritical } from "./plot.ts"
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

import { describe, expect, it } from "vitest"
import { formatPower, formatReactorPower } from "./format.ts"

describe("reactor power", () => {
  it.each([
    [0, "0 %"],
    [8e-7, "0 %"],
    [0.0000099999, "0 %"],
    [0.00001, "0.000010 %"],
    [0.000010001, "0.000010 %"],
    [0.000078, "0.000078 %"],
    [0.0000996, "0.00010 %"],
    [0.000999, "0.0010 %"],
    [0.001, "0.0010 %"],
    [0.005, "0.0050 %"],
    [9.96, "10 %"],
    [45, "45 %"],
    [99.6, "100 %"],
  ])("reads %s as %s", (power, text) => {
    expect(formatReactorPower(power)).toBe(text)
  })
})

describe("other power", () => {
  it.each([
    [0, "0 %"],
    [8e-7, "8.0e-7 %"],
    [0.000078, "7.8e-5 %"],
    [0.005, "0.0050 %"],
    [99.6, "100 %"],
  ])("reads %s as %s", (power, text) => {
    expect(formatPower(power)).toBe(text)
  })
})

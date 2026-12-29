import { describe, expect, it } from "vitest"
import {
  formatFixed,
  formatIntermediateRange,
  formatPeriod,
  formatPower,
  formatReactorPower,
} from "./format.ts"

describe("intermediate range", () => {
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
    expect(formatIntermediateRange(power)).toBe(text)
  })
})

describe("reactor power", () => {
  it.each([
    [0, "0.0 %"],
    [0.001, "0.0 %"],
    [0.96, "1.0 %"],
    [29.44, "29.4 %"],
    [100, "100.0 %"],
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

describe("a value that rounds to zero", () => {
  it.each([
    [-0.02, 1, "0.0"],
    [-0, 1, "0.0"],
    [-0.4, 0, "0"],
    [-0.06, 1, "-0.1"],
    [-7.44, 1, "-7.4"],
    [-12, 0, "-12"],
    [3.25, 1, "3.3"],
  ])("reads %f with %i decimals as %s", (value, decimals, text) => {
    expect(formatFixed(value, decimals)).toBe(text)
  })

  it("reads a period just below zero without a sign", () => {
    expect(formatPeriod(-0.2)).toBe("0 s")
    expect(formatPeriod(-80)).toBe("-80 s")
  })
})

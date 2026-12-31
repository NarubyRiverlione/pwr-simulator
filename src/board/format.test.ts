import { describe, expect, it } from "vitest"
import {
  formatFixed,
  formatIntermediateRange,
  formatPeriod,
  formatPower,
  formatReactivityTenths,
  formatReactorPower,
} from "./format.ts"

describe("intermediate range", () => {
  it.each([
    [0, "0 A"],
    [8e-7, "0 A"],
    [0.0000099999, "0 A"],
    [0.00001, "1.0e-10 A"],
    [0.0004, "4.0e-9 A"],
    [0.000996, "1.0e-8 A"],
    [0.001, "1.0e-8 A"],
    [0.9, "9.0e-6 A"],
    [1.1, "1.1e-5 A"],
    [25, "2.5e-4 A"],
    [99.6, "1.0e-3 A"],
    [100, "1.0e-3 A"],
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

describe("reactivity in tenths", () => {
  it.each([
    [0, "0.0 pcm"],
    [-0, "0.0 pcm"],
    [0.04, "0.0 pcm"],
    [-0.04, "0.0 pcm"],
    [0.06, "+0.1 pcm"],
    [-0.06, "-0.1 pcm"],
    [0.4, "+0.4 pcm"],
    [-5055.46, "-5055.5 pcm"],
  ])("reads %f as %s", (pcm, text) => {
    expect(formatReactivityTenths(pcm)).toBe(text)
  })
})

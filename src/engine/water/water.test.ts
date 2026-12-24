import { describe, expect, it } from "vitest"
import {
  liquid,
  saturationAtPressure,
  saturationAtTemperature,
  saturationPressure,
  saturationTemperature,
  steam,
} from "./index.ts"

// Density, enthalpy and cp, failing the test if there is no state
function present<T>(state: T | null): T {
  expect(state).not.toBeNull()
  return state as T
}

describe("liquid water", () => {
  it("takes °C and bar and gives density, enthalpy and cp", () => {
    // IF97 table 5, first column: 300 K, 3 MPa
    const state = present(liquid(26.85, 30))
    expect(state.density).toBeCloseTo(1 / 0.100215168e-2, 5)
    expect(state.enthalpy).toBeCloseTo(115.331273, 5)
    expect(state.cp).toBeCloseTo(4.17301218, 7)
  })

  it("covers the loop from cold shutdown to full power", () => {
    expect(present(liquid(50, 25)).density).toBeCloseTo(989, 0)
    expect(present(liquid(310, 155)).density).toBeCloseTo(705, 0)
  })

  it("detects boiling instead of computing liquid", () => {
    const boiling = saturationTemperature(155)
    expect(liquid(boiling - 0.01, 155)).not.toBeNull()
    expect(liquid(boiling + 0.01, 155)).toBeNull()
    expect(liquid(300, saturationPressure(300) - 0.01)).toBeNull()
    expect(liquid(300, saturationPressure(300))).not.toBeNull()
  })

  it("detects boiling above 350 °C and above the critical point", () => {
    expect(liquid(355, 155)).toBeNull()
    expect(liquid(400, 200)).toBeNull()
  })

  it("refuses subcooled water above 350 °C, which is not covered", () => {
    expect(() => liquid(352, 175)).toThrow(RangeError)
  })

  it.each([
    [-1, 155],
    [Number.NaN, 155],
    [300, -1],
    [300, Number.NaN],
    [300, 1001],
  ])("refuses %d °C and %d bar", (temperature, pressure) => {
    expect(() => liquid(temperature, pressure)).toThrow(RangeError)
  })
})

describe("steam", () => {
  it("takes °C and bar", () => {
    // IF97 table 15, first column: 300 K, 0.0035 MPa
    const state = present(steam(26.85, 0.035))
    expect(state.density).toBeCloseTo(1 / 39.4913866, 9)
    expect(state.enthalpy).toBeCloseTo(2549.91145, 4)
    expect(state.cp).toBeCloseTo(1.91300162, 7)
  })

  it("detects condensation", () => {
    expect(steam(300, saturationPressure(300) + 0.01)).toBeNull()
    expect(steam(300, saturationPressure(300))).not.toBeNull()
  })

  it("covers superheat above 350 °C outside region 3", () => {
    expect(steam(360, 175)).not.toBeNull()
    expect(steam(400, 200)).not.toBeNull()
    expect(() => steam(356, 175)).toThrow(RangeError)
  })

  it.each([
    [-1, 1],
    [801, 1],
    [300, 0],
  ])("refuses %d °C and %d bar", (temperature, pressure) => {
    expect(() => steam(temperature, pressure)).toThrow(RangeError)
  })
})

describe("saturation", () => {
  it("has data from 20 °C", () => {
    const cold = saturationAtTemperature(20)
    expect(cold.pressure).toBeCloseTo(0.0234, 4)
    expect(cold.liquid.density).toBeCloseTo(998.2, 1)
    expect(cold.liquid.enthalpy).toBeCloseTo(83.9, 1)
    expect(cold.steam.density).toBeCloseTo(0.0173, 4)
    expect(cold.steam.enthalpy).toBeCloseTo(2537, 0)
    expect(saturationAtPressure(cold.pressure).temperature).toBeCloseTo(20, 9)
  })

  it("gives the state at a pressure", () => {
    const state = saturationAtPressure(70)
    expect(state.pressure).toBe(70)
    expect(state.temperature).toBeCloseTo(saturationTemperature(70), 12)
    expect(state.liquid.density).toBeCloseTo(present(liquid(state.temperature, 70.000001)).density, 4)
    expect(state.steam.enthalpy).toBeGreaterThan(state.liquid.enthalpy)
  })

  it("continues above 350 °C up to the critical point", () => {
    // Research figure: Tsat is 354.67 °C at 175 bar
    expect(saturationAtPressure(175).temperature).toBeCloseTo(354.67, 2)
    const critical = saturationAtPressure(220.64)
    expect(critical.liquid.density).toBeCloseTo(critical.steam.density, 0)
  })

  // The two sources differ slightly; the limits are the accuracy the research asks for
  it("has no visible jump where the source changes at 350 °C", () => {
    const below = saturationAtTemperature(350)
    const above = saturationAtTemperature(350.000001)
    for (const phase of ["liquid", "steam"] as const) {
      expect(Math.abs(above[phase].density / below[phase].density - 1)).toBeLessThan(0.001)
      expect(Math.abs(above[phase].enthalpy - below[phase].enthalpy)).toBeLessThan(1)
    }
  })

  it.each([-1, 374, Number.NaN])("refuses %d °C", (temperature) => {
    expect(() => saturationAtTemperature(temperature)).toThrow(RangeError)
    expect(() => saturationPressure(temperature)).toThrow(RangeError)
  })

  it.each([0.001, 221, Number.NaN])("refuses %d bar", (pressure) => {
    expect(() => saturationTemperature(pressure)).toThrow(RangeError)
  })
})

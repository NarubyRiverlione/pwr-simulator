/**
 * The turbine sections against docs/research/turbine-run-up.md, section 4: the balance of the generic four-loop
 * plant [H1, page A12] and the table without the separator. Published figures are whole kJ/kg and whole percent.
 */
import { describe, expect, it } from "vitest"
import {
  betweenPressure,
  expand,
  expandTurbine,
  HIGH_PRESSURE_EFFICIENCY,
  LOW_PRESSURE_EFFICIENCY,
} from "./turbine.ts"
import { saturatedSteam, steamWith } from "./steamTable.ts"
import { steam } from "./water/index.ts"

// kJ/kg and mass fraction: the difference allowed from a published figure
function expectWithin(actual: number, published: number, tolerance: number) {
  expect(Math.abs(actual - published)).toBeLessThanOrEqual(tolerance)
}

// 263 °C at 12.4 bar, behind the reheater of the published plant
function reheated() {
  const state = steam(263, 12.4)
  if (state === null) throw new Error("not steam")
  return { pressure: 12.4, enthalpy: state.enthalpy, entropy: state.entropy, moisture: 0 }
}

describe("published heat balance", () => {
  // The published inlet is dry steam of 2785 kJ/kg, 2.6 above IF97 saturation: the enthalpy is what counts
  it("high pressure turbine, 61.9 bar dry to 13.3 bar", () => {
    const inlet = steamWith(61.9, "enthalpy", 2785)
    const outlet = expand(inlet, 13.3, HIGH_PRESSURE_EFFICIENCY)
    expectWithin(inlet.moisture, 0, 0)
    expectWithin(outlet.enthalpy, 2568, 3)
    expectWithin(outlet.moisture, 0.11, 0.005)
  })

  it("low pressure turbine, 12.4 bar and 263 °C to 95 mbar", () => {
    const inlet = reheated()
    const outlet = expand(inlet, 0.095, LOW_PRESSURE_EFFICIENCY)
    expectWithin(inlet.enthalpy, 2963, 1)
    expectWithin(outlet.enthalpy, 2381, 5)
    expectWithin(outlet.moisture, 0.08, 0.005)
  })
})

describe("without the separator", () => {
  it.each([
    [0.03, 801, 0.24],
    [0.085, 727, 0.23],
    [0.254, 641, 0.21],
  ])("condenser at %d bar, at full flow", (condenser, work, moisture) => {
    const inlet = saturatedSteam(76.3)
    const { between, exhaust } = expandTurbine(inlet, 1908, condenser)
    expect(between.pressure).toBe(12.5)
    expectWithin(inlet.enthalpy - exhaust.enthalpy, work, 1)
    expectWithin(exhaust.moisture, moisture, 0.005)
  })
})

describe("pressure between the sections", () => {
  it("follows the flow", () => {
    expect(betweenPressure(1908, 0.085)).toBe(12.5)
    expect(betweenPressure(954, 0.085)).toBe(6.25)
  })

  it.each([0, 1e-9, 1])("is that of the condenser at %d kg/s", (flow) => {
    expect(betweenPressure(flow, 0.085)).toBe(0.085)
    const inlet = saturatedSteam(76.3)
    const { between, exhaust } = expandTurbine(inlet, flow, 0.085)
    expect(exhaust).toBe(between)
    expect(between).toEqual(expand(inlet, 0.085, HIGH_PRESSURE_EFFICIENCY))
  })
})

describe("a section", () => {
  it.each([1, 2])("does nothing when the condenser is at or above %d bar of steam", (condenser) => {
    const inlet = saturatedSteam(1)
    expect(expandTurbine(inlet, 0, condenser)).toEqual({ between: inlet, exhaust: inlet })
  })

  it("keeps the entropy without losses, and the enthalpy without any work", () => {
    const inlet = reheated()
    for (const pressure of [12, 5, 0.095]) {
      expect(expand(inlet, pressure, 1).entropy).toBeCloseTo(inlet.entropy, 8)
      expect(expand(inlet, pressure, 0).enthalpy).toBeCloseTo(inlet.enthalpy, 6)
    }
  })

  it("leaves superheated steam superheated after a small drop", () => {
    const outlet = expand(reheated(), 11, LOW_PRESSURE_EFFICIENCY)
    expect(outlet.moisture).toBe(0)
    expect(outlet.enthalpy).toBeGreaterThan(saturatedSteam(11).enthalpy)
    expect(steamWith(11, "entropy", outlet.entropy).enthalpy).toBeCloseTo(outlet.enthalpy, 6)
  })
})

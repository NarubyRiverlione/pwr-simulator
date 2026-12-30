/** The published IAPWS check values, to the nine significant figures the releases print. */

import { describe, expect, it } from "vitest"
import { b23Pressure, region1, region2, saturationPressureMPa, saturationTemperatureK } from "./if97.ts"
import { supplementarySaturation } from "./sr1-86.ts"

// Equal within one unit of the last printed figure
function expectPublished(actual: number, published: number, figures = 9) {
  const unit = 10 ** (Math.floor(Math.log10(Math.abs(published))) - figures + 1)
  expect(Math.abs(actual - published)).toBeLessThan(unit)
}

describe("IAPWS-IF97 check values", () => {
  // Table 5: T/K, p/MPa, v, h, s, cp
  it.each([
    [300, 3, 0.100215168e-2, 0.115331273e3, 0.392294792, 0.417301218e1],
    [300, 80, 0.971180894e-3, 0.184142828e3, 0.368563852, 0.401008987e1],
    [500, 3, 0.1202418e-2, 0.975542239e3, 0.258041912e1, 0.465580682e1],
  ])("region 1 at %d K and %d MPa (table 5)", (t, p, volume, enthalpy, entropy, cp) => {
    const actual = region1(t, p)
    expectPublished(actual.volume, volume)
    expectPublished(actual.enthalpy, enthalpy)
    expectPublished(actual.entropy, entropy)
    expectPublished(actual.cp, cp)
  })

  // Table 15
  it.each([
    [300, 0.0035, 0.394913866e2, 0.254991145e4, 0.852238967e1, 0.191300162e1],
    [700, 0.0035, 0.923015898e2, 0.333568375e4, 0.101749996e2, 0.208141274e1],
    [700, 30, 0.542946619e-2, 0.263149474e4, 0.517540298e1, 0.103505092e2],
  ])("region 2 at %d K and %d MPa (table 15)", (t, p, volume, enthalpy, entropy, cp) => {
    const actual = region2(t, p)
    expectPublished(actual.volume, volume)
    expectPublished(actual.enthalpy, enthalpy)
    expectPublished(actual.entropy, entropy)
    expectPublished(actual.cp, cp)
  })

  it.each([
    [300, 0.353658941e-2],
    [500, 0.263889776e1],
    [600, 0.123443146e2],
  ])("saturation pressure at %d K (table 35)", (t, p) => {
    expectPublished(saturationPressureMPa(t), p)
  })

  it.each([
    [0.1, 0.372755919e3],
    [1, 0.453035632e3],
    [10, 0.584149488e3],
  ])("saturation temperature at %d MPa (table 36)", (p, t) => {
    expectPublished(saturationTemperatureK(p), t)
  })

  it("boundary between regions 2 and 3 (section 4)", () => {
    expectPublished(b23Pressure(623.15), 0.165291643e2)
  })
})

// SR1-86 table 1, converted from Pa and J/kg; the last argument of each value is the figures printed
describe("IAPWS SR1-86 check values", () => {
  it("at the triple point", () => {
    const s = supplementarySaturation(273.16)
    expectPublished(s.pressure, 611.657e-6, 6)
    expectPublished(s.dpdt, 44.436693e-6, 8)
    expectPublished(s.liquid.density, 999.789, 6)
    expectPublished(s.steam.density, 0.00485426, 6)
    expectPublished(s.alpha, -11.529101e-3, 8)
    expectPublished(s.liquid.enthalpy, 0.611786e-3, 6)
    expectPublished(s.steam.enthalpy, 2500.5, 5)
  })

  it("at the normal boiling point", () => {
    const s = supplementarySaturation(373.1243)
    expectPublished(s.pressure, 0.101325, 6)
    expectPublished(s.dpdt, 3.616e-3, 4)
    expectPublished(s.liquid.density, 958.365, 6)
    expectPublished(s.steam.density, 0.597586, 6)
    expectPublished(s.alpha, 417.65, 5)
    expectPublished(s.liquid.enthalpy, 419.05, 5)
    expectPublished(s.steam.enthalpy, 2675.7, 5)
  })

  it("at the critical point", () => {
    const s = supplementarySaturation(647.096)
    expectPublished(s.pressure, 22.064, 5)
    expectPublished(s.dpdt, 0.268, 3)
    expectPublished(s.liquid.density, 322, 3)
    expectPublished(s.steam.density, 322, 3)
    expectPublished(s.alpha, 1548, 4)
    expectPublished(s.liquid.enthalpy, 2086.6, 5)
    expectPublished(s.steam.enthalpy, 2086.6, 5)
  })
})

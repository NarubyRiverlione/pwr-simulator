/** The steam table of the turbine against the water equations that it is built from. */
import { describe, expect, it } from "vitest"
import { saturatedSteam, steamWith } from "./steamTable.ts"
import { saturationAtPressure, saturationTemperature, steam } from "./water/index.ts"

describe("steam table", () => {
  // Between the points of the table, from the coldest condenser to above the safety valves
  it.each([0.0141, 0.085, 1.0123, 12.5, 76.3, 100.01])("follows IF97 at %d bar", (pressure) => {
    const exact = saturationAtPressure(pressure)
    const dry = steam(saturationTemperature(pressure) + 1e-7, pressure)
    const table = saturatedSteam(pressure)
    expect(table.enthalpy).toBeCloseTo(exact.steam.enthalpy, 2)
    expect(table.entropy).toBeCloseTo(dry?.entropy ?? Number.NaN, 4)
  })

  it("gives the same wet steam for its enthalpy as for its entropy", () => {
    const fromEntropy = steamWith(1, "entropy", 6)
    const fromEnthalpy = steamWith(1, "enthalpy", fromEntropy.enthalpy)
    expect(fromEnthalpy.entropy).toBeCloseTo(6, 10)
    expect(fromEnthalpy.moisture).toBeCloseTo(fromEntropy.moisture, 10)
    expect(fromEntropy.moisture).toBeGreaterThan(0)
  })

  it("gives superheated steam as region 2 does", () => {
    const exact = steam(263, 12.4)
    const found = steamWith(12.4, "entropy", exact?.entropy ?? Number.NaN)
    expect(found.enthalpy).toBeCloseTo(exact?.enthalpy ?? Number.NaN, 6)
    expect(found.moisture).toBe(0)
  })

  it.each([0.006, 166, Number.NaN])("refuses %d bar", (pressure) => {
    expect(() => saturatedSteam(pressure)).toThrow(RangeError)
  })
})

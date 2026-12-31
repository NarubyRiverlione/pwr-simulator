import { describe, expect, it } from "vitest"
import { BYPASS_SETPOINT } from "./bypass.ts"
import { createHeater, saturationAt, steamFlowFor, tabledFeedwaterEnthalpy } from "./feedwater.ts"
import { atPressure } from "./saturation.ts"
import { liquid } from "./water/index.ts"
import type { State } from "./water/index.ts"

describe("the tabled enthalpy of feedwater", () => {
  it("is that of the water equation within 0.01 kJ/kg from 30 to 227 °C", () => {
    for (let temperature = 30; temperature <= 227; temperature += 0.73) {
      const exact = (liquid(temperature, BYPASS_SETPOINT) as State).enthalpy
      expect(Math.abs(tabledFeedwaterEnthalpy(temperature) - exact)).toBeLessThan(0.01)
    }
  })
})

describe("a heater", () => {
  it("starts at its temperature and adds nothing to warmer water", () => {
    expect(createHeater(30).outlet(12)).toBe(30)
    expect(createHeater(30).outlet(105)).toBe(105)
  })

  it("brings the water to the temperature of its extraction with a lag of 1 minute", () => {
    const heater = createHeater(30)
    for (let i = 0; i < 600; i++) heater.step(227, 0.1)
    expect((heater.outlet(12) - 30) / (227 - 30)).toBeCloseTo(0.632, 2)
  })

  it("keeps what the steam gave and the water has not taken", () => {
    const heater = createHeater(30)
    heater.exchange(500, 200, 0.1)
    heater.exchange(0, 100, 0.1)
    expect(heater.heat()).toBeCloseTo(20, 9)
  })
})

describe("extraction temperatures", () => {
  it.each([
    [26.5, 227],
    [7, 165],
    [4, 143.6],
  ])("water boils at %f bar at about %f °C", (pressure, temperature) => {
    expect(Math.abs(saturationAt(pressure) - temperature)).toBeLessThan(0.5)
  })
})

describe("steam flow", () => {
  // MW of full load, feedwater of the deaerator at 105 °C, steam at 76.3 bar
  it.each([
    [1, 14.8],
    [10, 147.7],
  ])("at %s %% of full load from 105 °C is %s kg/s", (percent, flow) => {
    const steam = steamFlowFor((percent / 100) * 3425, atPressure(76.3).steamEnthalpy, 105)
    expect(steam).toBeCloseTo(flow, 1)
  })
})

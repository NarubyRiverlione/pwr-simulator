import { describe, expect, it } from "vitest"
import { BYPASS_SETPOINT_RANGE, bypassFlow } from "./bypass.ts"
import {
  feedwaterEnthalpy,
  feedwaterTemperature,
  steamFlowFor,
  tabledFeedwaterEnthalpy,
} from "./feedwater.ts"
import { atPressure } from "./saturation.ts"

// MW of full load
const FULL_LOAD = 3425

describe("the tabled enthalpy of the bypass limit", () => {
  it("is that of the water equation within 0.01 kJ/kg over the whole curve", () => {
    for (let flow = 0; flow <= 2100; flow += 7.3)
      expect(Math.abs(tabledFeedwaterEnthalpy(flow) - feedwaterEnthalpy(flow))).toBeLessThan(0.01)
  })
})

describe("feedwater temperature", () => {
  it("is 30 °C without steam flow and 227 °C at and above full-load flow", () => {
    expect(feedwaterTemperature(0)).toBe(30)
    expect(feedwaterTemperature(1908)).toBeCloseTo(227, 2)
    expect(feedwaterTemperature(2500)).toBe(227)
  })

  it("rises with the steam flow", () => {
    let last = feedwaterTemperature(0)
    for (let flow = 10; flow <= 1900; flow += 10) {
      const temperature = feedwaterTemperature(flow)
      expect(temperature).toBeGreaterThanOrEqual(last)
      last = temperature
    }
    expect(last).toBeGreaterThan(226)
  })

  // Heat in percent of full load at 76.3 bar, feedwater in °C, steam flow in kg/s
  it.each([
    [1, 59, 14],
    [10, 122, 152],
    [30, 164, 497],
  ])("at %s %% of full load is %s °C with %s kg/s", (percent, temperature, flow) => {
    const steam = steamFlowFor((percent / 100) * FULL_LOAD, atPressure(76.3).steamEnthalpy)
    expect(Math.abs(steam - flow)).toBeLessThan(1)
    expect(Math.abs(feedwaterTemperature(steam) - temperature)).toBeLessThan(1)
    // The flow and the temperature belong to each other
    const carried = steam * (atPressure(76.3).steamEnthalpy - feedwaterEnthalpy(steam))
    expect(carried / 1000).toBeCloseTo((percent / 100) * FULL_LOAD, 3)
  })

  it("stays below the temperature of the steam generator with the bypass fully open", () => {
    const [low, high] = BYPASS_SETPOINT_RANGE
    for (let pressure = low; pressure <= high; pressure += 0.5) {
      const temperature = feedwaterTemperature(bypassFlow(1, pressure))
      expect(temperature).toBeLessThan(atPressure(pressure).temperature)
    }
  })

  it("lets a quarter of the bypass take about 55 MW at 9 bar", () => {
    const flow = bypassFlow(0.25, 9)
    const takes = (flow * (atPressure(9).steamEnthalpy - feedwaterEnthalpy(flow))) / 1000
    // Measured 55.45 MW
    expect(takes).toBeCloseTo(55, 0)
  })
})

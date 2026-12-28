/**
 * The feedwater of the steam generators and the high pressure heater that warms it (ADR 0013, ADR 0015). The curve is the
 * temperature of saturated water at the pressure of the extraction steam, which is in proportion to the steam flow and
 * follows it at once. The heater brings the water to the curve with a lag and never cools it, so water from a warmer
 * deaerator stays as warm.
 */
import { BYPASS_SETPOINT } from "./bypass.ts"
import { WATER_HEAT } from "./hotwell.ts"
import { atPressure } from "./saturation.ts"
import { liquid, saturationPressure } from "./water/index.ts"
import type { State } from "./water/index.ts"

// kg/s of steam at full load (A)
export const FULL_LOAD_STEAM = 1908
// °C without load and at full load and above (A)
const COLDEST = 30
const WARMEST = 227
// bar of the extraction steam at full load: that at which water boils at 227 °C (A)
const FULL_LOAD_EXTRACTION = saturationPressure(WARMEST)
// Seconds of lag of the high pressure heater behind the curve (A)
const HEATER_TIME_CONSTANT = 60 // (A)

// °C at this steam flow in kg/s
export function feedwaterTemperature(steamFlow: number): number {
  const extraction = (FULL_LOAD_EXTRACTION * steamFlow) / FULL_LOAD_STEAM
  return Math.min(Math.max(atPressure(extraction).temperature, COLDEST), WARMEST)
}

// kJ/kg at this steam flow in kg/s; the pressure of the feedwater hardly counts, so it is taken as the rated steam pressure
export const feedwaterEnthalpy = (steamFlow: number) =>
  (liquid(feedwaterTemperature(steamFlow), BYPASS_SETPOINT) as State).enthalpy

// MW that bring this flow of feedwater in kg/s, at this enthalpy, from deaerator water at this °C
export const feedwaterHeating = (feedwaterFlow: number, enthalpy: number, deaerator: number) =>
  (feedwaterFlow * (enthalpy - WATER_HEAT * deaerator)) / 1000

// kJ/kg at every degree of the curve
const BY_DEGREE = Array.from(
  { length: WARMEST - COLDEST + 1 },
  (_, degree) => (liquid(COLDEST + degree, BYPASS_SETPOINT) as State).enthalpy,
)

// kJ/kg of feedwater at this °C on the curve, from a table: the engine asks at every step
export function tabledFeedwaterEnthalpy(temperature: number): number {
  const degrees = temperature - COLDEST
  const below = Math.min(Math.max(Math.floor(degrees), 0), BY_DEGREE.length - 2)
  const [low, high] = [BY_DEGREE[below] as number, BY_DEGREE[below + 1] as number]
  return low + (degrees - below) * (high - low)
}

// Starts at rest at this steam flow in kg/s
export function createHighPressureHeater(steamFlow: number) {
  // °C the heater would bring the water to, behind the curve
  let heated = feedwaterTemperature(steamFlow)
  return {
    step: (flow: number, dt: number) => {
      heated += (feedwaterTemperature(flow) - heated) * (dt / HEATER_TIME_CONSTANT)
    },
    // °C of the water that leaves, from deaerator water at this °C
    outlet: (deaerator: number) => Math.max(heated, deaerator),
  }
}

// The kg/s of steam that carries these MW away, from the feedwater of that same flow to steam of this enthalpy in kJ/kg,
// with the deaerator at this °C. The feedwater moves far less than the flow, so putting the flow back in settles it
export function steamFlowFor(heat: number, steamEnthalpy: number, deaerator = 0): number {
  let flow = 0
  for (let i = 0; i < 12; i++) {
    const temperature = Math.max(feedwaterTemperature(flow), deaerator)
    flow = (heat * 1000) / (steamEnthalpy - tabledFeedwaterEnthalpy(temperature))
  }
  return flow
}

/**
 * The feedwater of the steam generators, which follows the load (ADR 0013). It is as warm as saturated water at the
 * pressure of the extraction steam that heats it, and that pressure is in proportion to the steam flow. The load is all
 * the steam that leaves the steam generators, and the temperature follows it at once. The curve needs only the flow, so
 * that the stand-in heater of a later milestone can use it. The feedwater heating is the heat that brings the feedwater
 * from the water in the deaerator to its temperature (ADR 0015).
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

// °C at this steam flow in kg/s
export function feedwaterTemperature(steamFlow: number): number {
  const extraction = (FULL_LOAD_EXTRACTION * steamFlow) / FULL_LOAD_STEAM
  return Math.min(Math.max(atPressure(extraction).temperature, COLDEST), WARMEST)
}

// kJ/kg at this steam flow in kg/s; the pressure of the feedwater hardly counts, so it is taken as the rated steam pressure
export const feedwaterEnthalpy = (steamFlow: number) =>
  (liquid(feedwaterTemperature(steamFlow), BYPASS_SETPOINT) as State).enthalpy

// MW that bring this flow of feedwater in kg/s from deaerator water at this °C to the temperature of the steam flow
export const feedwaterHeating = (feedwaterFlow: number, steamFlow: number, deaerator: number) =>
  (feedwaterFlow * (feedwaterEnthalpy(steamFlow) - WATER_HEAT * deaerator)) / 1000

// kJ/kg at every degree of the curve
const BY_DEGREE = Array.from(
  { length: WARMEST - COLDEST + 1 },
  (_, degree) => (liquid(COLDEST + degree, BYPASS_SETPOINT) as State).enthalpy,
)

// The same from a table, for the bypass limit: its alarm needs it at every step, and nothing in the plant follows from it
export function tabledFeedwaterEnthalpy(steamFlow: number): number {
  const degrees = feedwaterTemperature(steamFlow) - COLDEST
  const below = Math.min(Math.floor(degrees), BY_DEGREE.length - 2)
  const [low, high] = [BY_DEGREE[below] as number, BY_DEGREE[below + 1] as number]
  return low + (degrees - below) * (high - low)
}

// The kg/s of steam that carries these MW away, from the feedwater of that same flow to steam of this enthalpy in kJ/kg.
// The feedwater moves far less than the flow, so putting the flow back in settles it
export function steamFlowFor(heat: number, steamEnthalpy: number): number {
  let flow = 0
  for (let i = 0; i < 12; i++) flow = (heat * 1000) / (steamEnthalpy - feedwaterEnthalpy(flow))
  return flow
}

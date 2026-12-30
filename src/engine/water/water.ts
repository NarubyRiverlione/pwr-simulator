/**
 * Water and steam properties for the engine, in board units: °C, bar absolute, kg/m³, kJ/kg, kJ/(kg·K).
 * From The International Association for the Properties of Water and Steam (IAPWS, https://iapws.org):
 * IAPWS-IF97 regions 1, 2 and 4, and IAPWS SR1-86 for saturation above 350 °C.
 * A state outside what the equations cover throws a RangeError; a state on the other side of the saturation line
 * is not an error but gives null. Subcooled water and superheated steam above 350 °C that lie in region 3 are not
 * covered.
 */

import {
  b23Pressure,
  type Properties,
  region1,
  region2,
  saturationPressureMPa,
  saturationTemperatureK,
} from "./if97.ts"
import { CRITICAL_PRESSURE_MPA, CRITICAL_TEMPERATURE_K, supplementarySaturation } from "./sr1-86.ts"

export type State = {
  readonly density: number
  readonly enthalpy: number
  readonly entropy: number
  readonly cp: number
}

export type SaturatedState = { readonly density: number; readonly enthalpy: number }

export type Saturation = {
  readonly temperature: number
  readonly pressure: number
  readonly liquid: SaturatedState
  readonly steam: SaturatedState
}

const ZERO_C = 273.15
const BAR_PER_MPA = 10
// Upper limit of region 1, and of region 2 along the saturation line
const REGION_1_MAX_K = 623.15
// Upper limit of the lower temperature range of region 2
const REGION_2_MAX_K = 1073.15
const CRITICAL_C = CRITICAL_TEMPERATURE_K - ZERO_C
const CRITICAL_BAR = CRITICAL_PRESSURE_MPA * BAR_PER_MPA
// Eq. 31 extrapolated to 0 °C
const MIN_SATURATION_BAR = 0.00611213

function requireRange(value: number, min: number, max: number, what: string): void {
  // Written so that NaN fails too
  if (!(value >= min && value <= max)) throw new RangeError(`${what} ${value} is outside ${min} to ${max}`)
}

const toState = ({ volume, enthalpy, entropy, cp }: Properties): State => ({
  density: 1 / volume,
  enthalpy,
  entropy,
  cp,
})

// Saturation pressure at a temperature from 0 °C to the critical point
export function saturationPressure(temperature: number): number {
  requireRange(temperature, 0, CRITICAL_C, "Temperature")
  return saturationPressureMPa(temperature + ZERO_C) * BAR_PER_MPA
}

// Boiling temperature at a pressure up to the critical point
export function saturationTemperature(pressure: number): number {
  requireRange(pressure, MIN_SATURATION_BAR, CRITICAL_BAR, "Pressure")
  return saturationTemperatureK(pressure / BAR_PER_MPA) - ZERO_C
}

// Liquid water, or null when it would boil at this temperature and pressure
export function liquid(temperature: number, pressure: number): State | null {
  requireRange(temperature, 0, Number.MAX_VALUE, "Temperature")
  requireRange(pressure, 0, 1000, "Pressure")
  if (temperature > CRITICAL_C || pressure < saturationPressure(temperature)) return null
  requireRange(temperature, 0, REGION_1_MAX_K - ZERO_C, "Liquid temperature")
  return toState(region1(temperature + ZERO_C, pressure / BAR_PER_MPA))
}

// Superheated or saturated steam, or null when it would condense at this temperature and pressure
export function steam(temperature: number, pressure: number): State | null {
  const t = temperature + ZERO_C
  requireRange(temperature, 0, REGION_2_MAX_K - ZERO_C, "Temperature")
  requireRange(pressure, Number.MIN_VALUE, 1000, "Pressure")
  if (temperature <= CRITICAL_C && pressure > saturationPressure(temperature)) return null
  if (t > REGION_1_MAX_K) requireRange(pressure, 0, b23Pressure(t) * BAR_PER_MPA, "Steam pressure")
  return toState(region2(t, pressure / BAR_PER_MPA))
}

// Saturated water and steam at a temperature from 0 °C to the critical point
export function saturationAtTemperature(temperature: number): Saturation {
  requireRange(temperature, 0, CRITICAL_C, "Temperature")
  const t = temperature + ZERO_C
  if (t > REGION_1_MAX_K) {
    const { pressure, liquid, steam } = supplementarySaturation(t)
    return { temperature, pressure: pressure * BAR_PER_MPA, liquid, steam }
  }
  const p = saturationPressureMPa(t)
  const phase = (properties: Properties): SaturatedState => ({
    density: 1 / properties.volume,
    enthalpy: properties.enthalpy,
  })
  return { temperature, pressure: p * BAR_PER_MPA, liquid: phase(region1(t, p)), steam: phase(region2(t, p)) }
}

// Saturated water and steam at a pressure up to the critical point
export function saturationAtPressure(pressure: number): Saturation {
  return { ...saturationAtTemperature(saturationTemperature(pressure)), pressure }
}

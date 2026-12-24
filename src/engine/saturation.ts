/**
 * The saturation line as a table, so that the pressurizer and the steam generator can look it up by temperature, pressure, enthalpy or density
 * without iterating on the water equations at every step. Built once from water/; linear between the points.
 */
import { saturationAtTemperature } from "./water/index.ts"

// °C
const LOW = 20
const HIGH = 370
const SPACING = 0.25

export type SaturationPoint = {
  // °C and bar
  readonly temperature: number
  readonly pressure: number
  // kg/m³ and kJ/kg
  readonly waterDensity: number
  readonly waterEnthalpy: number
  readonly steamDensity: number
  readonly steamEnthalpy: number
}

const TABLE: readonly SaturationPoint[] = Array.from({ length: (HIGH - LOW) / SPACING + 1 }, (_, i) => {
  const { temperature, pressure, liquid, steam } = saturationAtTemperature(LOW + i * SPACING)
  return {
    temperature,
    pressure,
    waterDensity: liquid.density,
    waterEnthalpy: liquid.enthalpy,
    steamDensity: steam.density,
    steamEnthalpy: steam.enthalpy,
  }
})

// The point between two rows of the table; written out, as this runs many times in every step
function between(below: number, part: number): SaturationPoint {
  const a = TABLE[below] as SaturationPoint
  const b = TABLE[below + 1] as SaturationPoint
  const at = Math.min(Math.max(part, 0), 1)
  return {
    temperature: a.temperature + at * (b.temperature - a.temperature),
    pressure: a.pressure + at * (b.pressure - a.pressure),
    waterDensity: a.waterDensity + at * (b.waterDensity - a.waterDensity),
    waterEnthalpy: a.waterEnthalpy + at * (b.waterEnthalpy - a.waterEnthalpy),
    steamDensity: a.steamDensity + at * (b.steamDensity - a.steamDensity),
    steamEnthalpy: a.steamEnthalpy + at * (b.steamEnthalpy - a.steamEnthalpy),
  }
}

// The keys rise along the table; a value beyond it gives the point at that end
function search(key: "pressure" | "steamDensity" | "waterEnthalpy", value: number): SaturationPoint {
  let below = 0
  let above = TABLE.length - 1
  while (above - below > 1) {
    const middle = (below + above) >> 1
    if ((TABLE[middle] as SaturationPoint)[key] > value) above = middle
    else below = middle
  }
  const low = (TABLE[below] as SaturationPoint)[key]
  return between(below, (value - low) / ((TABLE[above] as SaturationPoint)[key] - low))
}

// The temperatures are evenly spaced, so the row is found directly
export function atTemperature(temperature: number): SaturationPoint {
  const row = (temperature - LOW) / SPACING
  const below = Math.min(Math.max(Math.floor(row), 0), TABLE.length - 2)
  return between(below, row - below)
}

export const atPressure = (pressure: number) => search("pressure", pressure)
export const atWaterEnthalpy = (enthalpy: number) => search("waterEnthalpy", enthalpy)
export const atSteamDensity = (density: number) => search("steamDensity", density)

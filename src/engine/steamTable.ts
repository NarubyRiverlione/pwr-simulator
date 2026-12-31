/**
 * Steam at a pressure, wet or superheated, with its enthalpy and entropy, for the turbine: bar absolute, kJ/kg and
 * kJ/(kg·K). The saturation line is a table built once from IF97 regions 1 and 2 in water/, linear in pressure
 * between its points, as the turbine looks it up several times in every step. It covers 0 to 350 °C (0.0062 to
 * 165.29 bar). Superheated steam comes from region 2 itself.
 */
import { type Properties, region1, region2, saturationPressureMPa } from "./water/if97.ts"

export type Steam = {
  readonly pressure: number
  readonly enthalpy: number
  readonly entropy: number
  // Mass fraction of water in the steam, 0 to 1
  readonly moisture: number
}

const ZERO_C = 273.15
const BAR_PER_MPA = 10
// °C
const HIGH = 350
const SPACING = 0.25

type Row = {
  // K and bar
  readonly temperature: number
  readonly pressure: number
  // Saturated water and saturated steam
  readonly waterEnthalpy: number
  readonly waterEntropy: number
  readonly steamEnthalpy: number
  readonly steamEntropy: number
}

const TABLE: readonly Row[] = Array.from({ length: HIGH / SPACING + 1 }, (_, i) => {
  const temperature = ZERO_C + i * SPACING
  const p = saturationPressureMPa(temperature)
  const water = region1(temperature, p)
  const vapour = region2(temperature, p)
  return {
    temperature,
    pressure: p * BAR_PER_MPA,
    waterEnthalpy: water.enthalpy,
    waterEntropy: water.entropy,
    steamEnthalpy: vapour.enthalpy,
    steamEntropy: vapour.entropy,
  }
})

// The saturation line at a pressure, between two rows of the table
function saturation(pressure: number): Row {
  let below = 0
  let above = TABLE.length - 1
  // Written so that NaN fails too
  if (!(pressure >= (TABLE[below] as Row).pressure && pressure <= (TABLE[above] as Row).pressure))
    throw new RangeError(`Pressure ${pressure} is outside the steam table`)
  while (above - below > 1) {
    const middle = (below + above) >> 1
    if ((TABLE[middle] as Row).pressure > pressure) above = middle
    else below = middle
  }
  const a = TABLE[below] as Row
  const b = TABLE[above] as Row
  const part = (pressure - a.pressure) / (b.pressure - a.pressure)
  const between = (key: keyof Row) => a[key] + part * (b[key] - a[key])
  return {
    temperature: between("temperature"),
    pressure,
    waterEnthalpy: between("waterEnthalpy"),
    waterEntropy: between("waterEntropy"),
    steamEnthalpy: between("steamEnthalpy"),
    steamEntropy: between("steamEntropy"),
  }
}

// kJ/kg of saturated water at a pressure
export const waterWith = (pressure: number): number => saturation(pressure).waterEnthalpy

export function saturatedSteam(pressure: number): Steam {
  const { steamEnthalpy, steamEntropy } = saturation(pressure)
  return { pressure, enthalpy: steamEnthalpy, entropy: steamEntropy, moisture: 0 }
}

// K, the step at which the search for a superheated temperature ends
const TEMPERATURE_STEP = 1e-6

// Superheated steam, at its K. Newton's method from saturation, with dh/dT = cp and ds/dT = cp/T
function superheatedState(
  line: Row,
  known: "enthalpy" | "entropy",
  value: number,
): Properties & { readonly temperature: number } {
  const p = line.pressure / BAR_PER_MPA
  let temperature = line.temperature
  let state = region2(temperature, p)
  let step = Number.POSITIVE_INFINITY
  for (let i = 0; i < 20 && Math.abs(step) > TEMPERATURE_STEP; i++) {
    step = (value - state[known]) / (known === "enthalpy" ? state.cp : state.cp / temperature)
    temperature += step
    state = region2(temperature, p)
  }
  return { ...state, temperature }
}

function superheated(line: Row, known: "enthalpy" | "entropy", value: number): Steam {
  const state = superheatedState(line, known, value)
  return { pressure: line.pressure, enthalpy: state.enthalpy, entropy: state.entropy, moisture: 0 }
}

// °C of steam at a pressure that has this enthalpy: that of saturation where it is wet
export function temperatureWith(pressure: number, enthalpy: number): number {
  const line = saturation(pressure)
  if (enthalpy <= line.steamEnthalpy) return line.temperature - ZERO_C
  return superheatedState(line, "enthalpy", enthalpy).temperature - ZERO_C
}

// The steam at a pressure that has this enthalpy or this entropy, not less than that of saturated water
export function steamWith(pressure: number, known: "enthalpy" | "entropy", value: number): Steam {
  const line = saturation(pressure)
  const { waterEnthalpy, waterEntropy, steamEnthalpy, steamEntropy } = line
  const water = known === "enthalpy" ? waterEnthalpy : waterEntropy
  const vapour = known === "enthalpy" ? steamEnthalpy : steamEntropy
  if (value > vapour) return superheated(line, known, value)
  const quality = (value - water) / (vapour - water)
  return {
    pressure,
    enthalpy: waterEnthalpy + quality * (steamEnthalpy - waterEnthalpy),
    entropy: waterEntropy + quality * (steamEntropy - waterEntropy),
    moisture: 1 - quality,
  }
}

/**
 * The feedwater of the steam generators and the two heaters that warm it on steam of the turbine (ADR 0015, ADR 0023):
 * the low pressure heater, before the deaerator, and the high pressure heater, before the steam generators. A heater
 * brings the water to the temperature of saturated water at its extraction pressure, in proportion to the turbine flow,
 * with a lag, and never cools it, so water that comes in warmer stays as warm. Without turbine steam it adds nothing.
 * What the lag holds back or still gives is kept in the heater, so that the heat of the steam and of the water balance.
 */
import { BYPASS_SETPOINT } from "./bypass.ts"
import { atPressure } from "./saturation.ts"
import { liquid } from "./water/index.ts"
import type { State } from "./water/index.ts"

// kg/s of steam from the steam generators at full power (A)
export const FULL_LOAD_STEAM = 1908
// kg/s of that through the high pressure turbine at 100 % turbine load: the reheater takes the rest
export const FULL_LOAD_TURBINE_STEAM = 1743
// °C of the coldest and the warmest water in the table of enthalpies
const COLDEST = 30
const WARMEST = 227
// Seconds of lag of a heater behind its extraction (A)
const HEATER_TIME_CONSTANT = 60 // (A)
// K the drain of a heater leaves warmer than the water that comes into it (A)
export const DRAIN_APPROACH = 10 // (A)

// kJ/kg at every degree of the table; the pressure of the feedwater hardly counts, so it is the rated steam pressure
const BY_DEGREE = Array.from(
  { length: WARMEST - COLDEST + 1 },
  (_, degree) => (liquid(COLDEST + degree, BYPASS_SETPOINT) as State).enthalpy,
)

// kJ/kg of feedwater at this °C, from a table: the engine asks at every step
export function tabledFeedwaterEnthalpy(temperature: number): number {
  const degrees = temperature - COLDEST
  const below = Math.min(Math.max(Math.floor(degrees), 0), BY_DEGREE.length - 2)
  const [low, high] = [BY_DEGREE[below] as number, BY_DEGREE[below + 1] as number]
  return low + (degrees - below) * (high - low)
}

// °C at which water boils at an extraction of this many bar
export const saturationAt = (pressure: number) => atPressure(pressure).temperature

// Starts at rest at this °C
export function createHeater(start: number) {
  // °C the heater would bring the water to, behind its extraction
  let heated = start
  // MJ that the steam has given and the water not yet taken
  let held = 0
  return {
    // Takes the °C that the extraction would bring the water to
    step: (target: number, dt: number) => {
      heated += (target - heated) * (dt / HEATER_TIME_CONSTANT)
    },
    // °C of the water that leaves, from water at this °C
    outlet: (inlet: number) => Math.max(heated, inlet),
    // Takes the MW of the steam condensing in it and those the water takes up
    exchange: (steam: number, water: number, dt: number) => {
      held += (steam - water) * dt
    },
    heat: () => held,
  }
}

// The kg/s of steam that carries these MW away, from feedwater at this °C to steam of this enthalpy in kJ/kg
export const steamFlowFor = (heat: number, steamEnthalpy: number, temperature: number) =>
  (heat * 1000) / (steamEnthalpy - tabledFeedwaterEnthalpy(temperature))

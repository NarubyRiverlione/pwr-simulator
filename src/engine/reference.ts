/**
 * The reference temperature (ADR 0022): the coolant average that belongs to the turbine load, which the operator follows
 * with rods and boron. No lag. With the breaker open the load is the steam that holds the rotor at speed, so it then
 * reads a little over its no load value. The programme carries what a diagram of it needs.
 */
import { COOLANT_OFF_BAND, LIMITS } from "./protection/limits.ts"

// °C at no load, and K more at full load
const NO_LOAD = 291.7 // (A)
const RISE = 17.3 // (A)

// Takes the turbine load in percent
export const referenceTemperature = (turbineLoad: number) => NO_LOAD + (RISE * turbineLoad) / 100

// °C the reference at no and at full load, K around it without a warning, and °C below which rod withdrawal is blocked
export const COOLANT_PROGRAMME = {
  atNoLoad: referenceTemperature(0),
  atFullLoad: referenceTemperature(100),
  band: COOLANT_OFF_BAND,
  withdrawalBlock: LIMITS.coolantCold.at,
} as const

export type CoolantProgramme = typeof COOLANT_PROGRAMME

/**
 * The high and low pressure turbine (ADR 0021) as pure functions, in bar absolute, kg/s and kJ/kg. Each section
 * expands at constant entropy to its outlet pressure and keeps a share of that enthalpy drop. The shaft work is
 * the flow times the enthalpy that the steam loses. Values and the published balance that they reproduce are in
 * docs/research/turbine-run-up.md, section 4. There is no separator or reheater: wet steam goes on as it is.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { type Steam, steamWith } from "./steamTable.ts"

export const HIGH_PRESSURE_EFFICIENCY = 0.77 // (A)
export const LOW_PRESSURE_EFFICIENCY = 0.73 // (A)
// bar between the sections at full load steam flow
const FULL_LOAD_BETWEEN = 12.5

export const betweenPressure = (flow: number, condenserPressure: number) =>
  Math.max((FULL_LOAD_BETWEEN * flow) / FULL_LOAD_STEAM, condenserPressure)

// A section with nothing to expand into leaves the steam as it is
export function expand(inlet: Steam, outletPressure: number, efficiency: number): Steam {
  if (outletPressure >= inlet.pressure) return inlet
  const ideal = steamWith(outletPressure, "entropy", inlet.entropy)
  return steamWith(
    outletPressure,
    "enthalpy",
    inlet.enthalpy - efficiency * (inlet.enthalpy - ideal.enthalpy),
  )
}

// Both sections in a row. With no flow the pressure between them is that of the condenser
export function expandTurbine(inlet: Steam, flow: number, condenserPressure: number) {
  const between = expand(inlet, betweenPressure(flow, condenserPressure), HIGH_PRESSURE_EFFICIENCY)
  const exhaust = expand(between, condenserPressure, LOW_PRESSURE_EFFICIENCY)
  return { between, exhaust }
}

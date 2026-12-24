/**
 * The estimate of the electrical output: a share of the heat the steam generators carry off. No turbine or generator
 * is modelled (ADR 0002) and nothing in the plant depends on it.
 */

// MWe per MW of heat carried off, about right for Sizewell B (A)
const EFFICIENCY = 0.35
// Percent reactor power from which the generator is on the grid (A)
const ON_GRID_POWER = 15

export type ElectricalOutputInput = {
  // MW passed to the steam generators
  readonly heat: number
  // kg/s
  readonly steamFlow: number
  // Percent of full power
  readonly power: number
  readonly scrammed: boolean
}

// MWe
export function electricalOutput({ heat, steamFlow, power, scrammed }: ElectricalOutputInput): number {
  // A scram trips the turbine, though decay heat still makes steam
  if (scrammed || power < ON_GRID_POWER || steamFlow <= 0) return 0
  return EFFICIENCY * Math.max(heat, 0)
}

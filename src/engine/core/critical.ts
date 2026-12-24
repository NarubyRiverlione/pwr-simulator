/**
 * The rod positions that make a preset critical: the engine solves them for zero reactivity (ADR 0003).
 */
import type { Bank, PlantState } from "../presets.ts"
import { CONTROL_BANKS, fromPercent, JOIN_WITHDRAWING, TRAVEL, toPercent, wholeSteps } from "../rods/banks.ts"
import { reactivity } from "./reactivity.ts"
import type { Conditions } from "./reactivity.ts"

// Halvings of the travel; far finer than the smallest rod movement
const HALVINGS = 30

// The rods at a point from 0 to 100 of a way out that only ever adds reactivity
type Way = (percent: number) => PlantState["rods"]

function solve(conditions: Conditions, way: Way): PlantState["rods"] {
  let low = 0
  let high = 100
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2
    if (reactivity({ ...conditions, rods: way(middle) }) < 0) low = middle
    else high = middle
  }
  // Rods rest on whole steps only, so the nearest one; its boron makes up the rest
  return toPercent(wholeSteps(fromPercent(way(low))))
}

const withBank = (rods: PlantState["rods"], bank: Bank, percent: number) => ({
  ...rods,
  [bank]: rods[bank].map(() => percent),
})

export function solveCritical(conditions: Conditions, bank: Bank): PlantState["rods"] {
  return solve(conditions, (percent) => withBank(conditions.rods, bank, percent))
}

// The control banks where the sequence would have them: each follows the one before at the overlap
export function solveCriticalInSequence(conditions: Conditions): PlantState["rods"] {
  const overlap = (JOIN_WITHDRAWING / TRAVEL) * 100
  const end = 100 + overlap * (CONTROL_BANKS.length - 1)
  return solve(conditions, (percent) => {
    const travelled = (percent / 100) * end
    return CONTROL_BANKS.reduce(
      (rods, bank, i) => withBank(rods, bank, Math.min(Math.max(travelled - i * overlap, 0), 100)),
      conditions.rods,
    )
  })
}

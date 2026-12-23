/**
 * The rod position that makes a preset critical: the engine solves it for zero reactivity (ADR 0003).
 */
import type { Bank, PlantState } from "../presets.ts"
import { fromPercent, toPercent } from "../rods/banks.ts"
import { reactivity } from "./reactivity.ts"
import type { Conditions } from "./reactivity.ts"

// Halvings of the travel; far finer than the smallest rod movement
const HALVINGS = 30

export function solveCritical(conditions: Conditions, bank: Bank): PlantState["rods"] {
  const at = (percent: number) => ({ ...conditions.rods, [bank]: conditions.rods[bank].map(() => percent) })
  let low = 0
  let high = 100
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2
    // Withdrawing only ever adds reactivity
    if (reactivity({ ...conditions, rods: at(middle) }) < 0) low = middle
    else high = middle
  }
  // On a position the rod drive can hold, so that loading moves nothing
  return toPercent(fromPercent(at(low)))
}

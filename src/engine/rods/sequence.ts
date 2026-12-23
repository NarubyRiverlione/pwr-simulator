/**
 * The rod sequence: A, B, C, D with overlap, applied to wherever the rods are (ADR 0008), and the next-group
 * advice that goes with it. The advice guides withdrawal only and never changes the selection.
 */
import type { Bank } from "../presets.ts"
import {
  CONTROL_BANKS,
  fullyOut,
  JOIN_INSERTING,
  JOIN_WITHDRAWING,
  ROD_GROUPS,
  shutdownBanksOut,
  UNITS_PER_STEP,
} from "./banks.ts"
import type { Positions } from "./banks.ts"

export type Direction = "in" | "out"

// Whether the leading bank is far enough for the next to join; with uneven groups, the one that lags decides
function pastOverlapPoint(positions: Positions, lead: Bank, direction: Direction): boolean {
  return direction === "out"
    ? Math.min(...positions[lead]) >= JOIN_WITHDRAWING
    : Math.max(...positions[lead]) <= JOIN_INSERTING
}

// The control banks the lever moves with the sequence selected: the leading bank and, in the overlap, the next
export function sequenceBanks(positions: Positions, direction: Direction): Bank[] {
  const out = direction === "out"
  const order = out ? CONTROL_BANKS : [...CONTROL_BANKS].reverse()
  const unfinished = (bank: Bank) =>
    out ? !fullyOut(positions, bank) : positions[bank].some((units) => units > 0)
  const index = order.findIndex(unfinished)
  const lead = order[index]
  if (lead === undefined) return []
  const joined = pastOverlapPoint(positions, lead, direction)
  const next = order[index + 1]
  return joined && next !== undefined && unfinished(next) ? [lead, next] : [lead]
}

// The group of a bank that is more than one step behind the other, if any
function lagging(positions: Positions, bank: Bank): string | undefined {
  const lowest = Math.min(...positions[bank])
  if (Math.max(...positions[bank]) - lowest <= UNITS_PER_STEP) return undefined
  const group = positions[bank].indexOf(lowest)
  return ROD_GROUPS.find((other) => other.bank === bank && other.group === group)?.name
}

// Text of the next-group LCD; blank while inserting and when all are out
export function nextGroup(positions: Positions, inserting: boolean): string {
  if (inserting) return ""
  if (!shutdownBanksOut(positions)) return "NEXT: SHUTDOWN BANKS"
  const banks = sequenceBanks(positions, "out")
  if (banks.length === 0) return ""
  const behind = banks.map((bank) => lagging(positions, bank)).find((name) => name !== undefined)
  return `NEXT: ${behind ?? banks.join(" + ")}`
}

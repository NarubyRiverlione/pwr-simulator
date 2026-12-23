/**
 * The rod drive: the selection, the lever and the movement of the rods, with the withdrawal blocks
 * (ADR 0007, 0008). Insertion is never blocked. Nothing is selected until the operator selects it.
 */
import type { PlantState } from "../presets.ts"
import {
  CLUSTERS,
  CONTROL_SPEED,
  fromPercent,
  isControlBank,
  ROD_GROUPS,
  SHUTDOWN_SPEED,
  shutdownBanksOut,
  toPercent,
  TRAVEL,
} from "./banks.ts"
import type { Positions, RodGroup } from "./banks.ts"
import { nextGroup, sequenceBanks } from "./sequence.ts"
import type { Direction } from "./sequence.ts"

// "sequence", a bank such as "B" or a rod group such as "B1"
export type RodSelection = string

// Average coolant temperature in °C below which no rods can be withdrawn
const COLD_BLOCK_CELSIUS = 288

export const COLD_BLOCK = `WITHDRAWAL BLOCKED: COOLANT BELOW ${COLD_BLOCK_CELSIUS} °C`
export const SHUTDOWN_BLOCK = "CONTROL BANKS BLOCKED: SHUTDOWN BANKS NOT OUT"
export const NOTHING_SELECTED = "NO RODS SELECTED"

type Result = { readonly ok: true } | { readonly ok: false; readonly reason: string }

const OK: Result = { ok: true }

const refuse = (reason: string): Result => ({ ok: false, reason })

// The groups a single bank or group selection stands for; none for the sequence or an unknown name
function selected(selection: RodSelection): RodGroup[] {
  return ROD_GROUPS.filter(({ bank, name }) => bank === selection || name === selection)
}

const isSelection = (selection: string) =>
  selection === "sequence" || Object.keys(CLUSTERS).includes(selection) || selected(selection).length > 0

const nameOf = (selection: RodSelection) => (selection === "sequence" ? "rod sequence" : selection)

export type RodSnapshot = {
  // Percent withdrawn per rod group of each bank
  readonly rods: PlantState["rods"]
  readonly rodSelection: RodSelection | null
  // The direction the lever is held in, null when it has sprung back
  readonly lever: Direction | null
  readonly nextGroup: string
}

export function createRodDrive(initial: PlantState["rods"], record: (text: string) => void) {
  const positions: Positions = fromPercent(initial)
  let selection: RodSelection | null = null
  let lever: Direction | null = null

  // Why the selected rods cannot be withdrawn, or nothing if they can
  const block = (plant: PlantState): string | undefined => {
    if (plant.coolantAverage < COLD_BLOCK_CELSIUS) return COLD_BLOCK
    const control = selection === "sequence" || selected(selection ?? "").some((g) => isControlBank(g.bank))
    return control && !shutdownBanksOut(positions) ? SHUTDOWN_BLOCK : undefined
  }

  return {
    select: (next: RodSelection): Result => {
      if (!isSelection(next)) return refuse(`No rods called ${next}`)
      if (next === selection) return OK
      selection = next
      lever = null
      record(`Selected ${nameOf(next)}`)
      return OK
    },
    move: (direction: Direction, plant: PlantState): Result => {
      if (direction !== "in" && direction !== "out") return refuse(`No lever direction ${direction}`)
      if (selection === null) return refuse(NOTHING_SELECTED)
      const reason = direction === "out" ? block(plant) : undefined
      if (reason !== undefined) return refuse(reason)
      if (lever === direction) return OK
      lever = direction
      record(`Rods ${direction}: ${nameOf(selection)}`)
      return OK
    },
    release: (): Result => {
      lever = null
      return OK
    },
    step: (plant: PlantState) => {
      if (lever === null || selection === null) return
      // A block that appears while the lever is held stops the rods
      if (lever === "out" && block(plant) !== undefined) return
      const sign = lever === "out" ? 1 : -1
      const groups =
        selection === "sequence"
          ? sequenceBanks(positions, lever).flatMap((bank) => selected(bank))
          : selected(selection)
      for (const { bank, group } of groups) {
        const speed = isControlBank(bank) ? CONTROL_SPEED : SHUTDOWN_SPEED
        const moved = (positions[bank][group] as number) + sign * speed
        positions[bank][group] = Math.min(TRAVEL, Math.max(0, moved))
      }
    },
    // The withdrawal blocks that stand now, whatever is selected
    blocks: (plant: PlantState): string[] => [
      ...(plant.coolantAverage < COLD_BLOCK_CELSIUS ? [COLD_BLOCK] : []),
      ...(shutdownBanksOut(positions) ? [] : [SHUTDOWN_BLOCK]),
    ],
    snapshot: (): RodSnapshot => ({
      rods: toPercent(positions),
      rodSelection: selection,
      lever,
      nextGroup: nextGroup(positions, lever === "in"),
    }),
  }
}

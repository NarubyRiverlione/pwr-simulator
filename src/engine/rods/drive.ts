/**
 * The rod drive: the selection, the lever and the movement of the rods, with the withdrawal blocks
 * (ADR 0007, 0008) and the rod drop of a scram. Insertion is never blocked. Nothing is selected until the operator selects it.
 */
import type { PlantState } from "../presets.ts"
import { LIMITS } from "../protection/limits.ts"
import { coldBlocks, shortPeriodBlocks } from "../protection/protection.ts"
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

// How much quicker the rods move on the fast setting, a simulator convenience the plant does not have
export const FAST_FACTOR = 10

// "sequence", a bank such as "B" or a rod group such as "B1"
export type RodSelection = string

// Units a dropping rod falls in one engine step: full travel in 2.4 s (A)
const DROP_SPEED = TRAVEL / 24

export const COLD_BLOCK = `WITHDRAWAL BLOCKED: COOLANT BELOW ${LIMITS.coolantCold.at} °C`
export const SHUTDOWN_BLOCK = "CONTROL BANKS BLOCKED: SHUTDOWN BANKS NOT OUT"
export const PERIOD_BLOCK = "WITHDRAWAL BLOCKED: PERIOD SHORT"
export const SCRAM_BLOCK = "WITHDRAWAL BLOCKED: SCRAM NOT RESET"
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
  readonly fastRods: boolean
  // The lever stays where it is put until it is pressed again
  readonly latching: boolean
  // Names of the rod groups that moved in the last engine step
  readonly moving: readonly string[]
  readonly nextGroup: string
}

// What the protections tell the rod drive
export type Interlocks = {
  readonly scrammed: () => boolean
  // Reactor period in seconds, null is infinite
  readonly period: () => number | null
  // Whether the status shows the period block, which outlasts the block while the lever is held against it
  readonly shortPeriodShown: () => boolean
}

export function createRodDrive(
  initial: PlantState["rods"],
  record: (text: string) => void,
  interlocks: Interlocks,
) {
  const positions: Positions = fromPercent(initial)
  let selection: RodSelection | null = null
  let lever: Direction | null = null

  let moving: string[] = []
  let fast = false
  let latching = false

  // The lever is held on out, whether or not the rods may follow
  let pullingOut = false

  // The blocks that stop every rod
  const general = (plant: PlantState, shortPeriod: boolean): string[] => [
    ...(interlocks.scrammed() ? [SCRAM_BLOCK] : []),
    ...(coldBlocks(plant.coolantAverage) ? [COLD_BLOCK] : []),
    ...(shortPeriod ? [PERIOD_BLOCK] : []),
  ]

  // Why the selected rods cannot be withdrawn, or nothing if they can; only asked with rods selected
  const block = (plant: PlantState): string | undefined => {
    const stopped = general(plant, shortPeriodBlocks(interlocks.period()))[0]
    if (stopped !== undefined) return stopped
    const control =
      selection === "sequence" || selected(selection as RodSelection).some((g) => isControlBank(g.bank))
    return control && !shutdownBanksOut(positions) ? SHUTDOWN_BLOCK : undefined
  }

  const stop = (): Result => {
    lever = null
    moving = []
    pullingOut = false
    return OK
  }

  let percent = toPercent(positions)
  const allIn = () => Object.values(positions).every((groups) => groups.every((units) => units === 0))

  // The rod drop of a scram: every rod falls, whatever the lever and the selection say
  const drop = () => {
    lever = null
    if (allIn()) return
    moving = ROD_GROUPS.filter(({ bank, group }) => (positions[bank][group] as number) > 0).map(
      ({ name }) => name,
    )
    for (const groups of Object.values(positions))
      for (const [i, units] of groups.entries()) groups[i] = Math.max(0, units - DROP_SPEED)
    percent = toPercent(positions)
  }

  const driveGroup = ({ bank, group, name }: RodGroup, sign: number) => {
    const speed = (isControlBank(bank) ? CONTROL_SPEED : SHUTDOWN_SPEED) * (fast ? FAST_FACTOR : 1)
    const from = positions[bank][group] as number
    const to = Math.min(TRAVEL, Math.max(0, from + sign * speed))
    if (to !== from) moving.push(name)
    positions[bank][group] = to
  }

  // One engine step of the selected rods in the direction of the lever
  const drive = (direction: Direction, rodSelection: RodSelection) => {
    const sign = direction === "out" ? 1 : -1
    const groups =
      rodSelection === "sequence"
        ? sequenceBanks(positions, direction).flatMap((bank) => selected(bank))
        : selected(rodSelection)
    for (const group of groups) driveGroup(group, sign)
    percent = toPercent(positions)
    // At the end of travel there is nothing left to drive
    if (latching && moving.length === 0) stop()
  }

  // A block that appears while the lever is held stops the rods. A latched lever lets go, so that they never
  // start again on their own
  const stoppedByBlock = (direction: Direction, plant: PlantState): boolean => {
    if (direction !== "out" || block(plant) === undefined) return false
    if (latching) stop()
    return true
  }

  // Puts the lever in a direction, unless a withdrawal block refuses it
  const hold = (direction: Direction, rodSelection: RodSelection, plant: PlantState): Result => {
    pullingOut = direction === "out"
    const reason = direction === "out" ? block(plant) : undefined
    if (reason !== undefined) return refuse(reason)
    // Scrammed rods are already on their way in
    if (lever === direction || interlocks.scrammed()) return OK
    lever = direction
    record(`Rods ${direction}: ${nameOf(rodSelection)}`)
    return OK
  }

  return {
    select: (next: RodSelection): Result => {
      if (!isSelection(next)) return refuse(`No rods called ${next}`)
      if (next === selection) return OK
      selection = next
      lever = null
      moving = []
      pullingOut = false
      record(`Selected ${nameOf(next)}`)
      return OK
    },
    // The lever's rods only; rods dropping in a scram fall as they fall
    setFast: (on: boolean): Result => {
      if (on === fast) return OK
      fast = on
      record(`Rod speed ${on ? `fast, ${FAST_FACTOR}×` : "normal"}`)
      return OK
    },
    setLatching: (on: boolean): Result => {
      if (on === latching) return OK
      latching = on
      record(`Rod lever ${on ? "latches" : "springs back"}`)
      return stop()
    },
    stop,
    move: (direction: Direction, plant: PlantState): Result => {
      if (direction !== "in" && direction !== "out") return refuse(`No lever direction ${direction}`)
      if (selection === null) return refuse(NOTHING_SELECTED)
      // Pressing a latched lever again stops the rods
      if (latching && lever === direction) return stop()
      return hold(direction, selection, plant)
    },
    // Letting go of a latched lever leaves it where it is
    release: (): Result => {
      if (!latching || lever === null) return stop()
      pullingOut = lever === "out"
      return OK
    },
    // Whether the operator is trying to withdraw
    pullingOut: () => pullingOut,
    allIn,
    step: (plant: PlantState) => {
      moving = []
      if (interlocks.scrammed()) return drop()
      if (lever === null || selection === null) return
      if (stoppedByBlock(lever, plant)) return
      drive(lever, selection)
    },
    // The withdrawal blocks that stand now, whatever is selected
    blocks: (plant: PlantState): string[] => [
      ...general(plant, interlocks.shortPeriodShown()),
      ...(shutdownBanksOut(positions) ? [] : [SHUTDOWN_BLOCK]),
    ],
    // Rebuilt only when rods move, as every step asks for it
    positions: () => percent,
    snapshot: (): RodSnapshot => ({
      rods: percent,
      rodSelection: selection,
      lever: interlocks.scrammed() ? null : lever,
      fastRods: fast,
      latching,
      moving,
      nextGroup: nextGroup(positions, lever === "in"),
    }),
  }
}

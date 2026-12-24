/**
 * The rod drive: the selection, the lever and the movement of the rods, with the withdrawal blocks
 * (ADR 0007, 0008) and the rod drop of a scram. Insertion is never blocked. Nothing is selected until the operator selects it.
 * Rods come to rest on whole steps only: a step that has started is finished in the direction of travel, never undone.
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
  UNITS_PER_STEP,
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
  // Those of them that are on their way out, with the lever held or finishing a step
  readonly movingOut: readonly string[]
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
  // The direction each rod group last moved in, which is where a step it has started ends
  const heading = new Map<string, number>()
  // A press no engine step has answered yet: it moves its rods even if the lever is let go at once
  let tapped: { readonly direction: Direction; readonly selection: RodSelection } | null = null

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

  // A group that has not moved yet is where its preset put it, with no step started
  const midStep = ({ bank, group, name }: RodGroup) =>
    heading.has(name) && (positions[bank][group] as number) % UNITS_PER_STEP !== 0

  // Rods between two steps are still on their way, the others have come to rest
  const letGo = () => {
    lever = null
    moving = ROD_GROUPS.filter((group) => midStep(group) && moving.includes(group.name)).map(
      ({ name }) => name,
    )
  }

  const stop = (): Result => {
    letGo()
    pullingOut = false
    return OK
  }

  let percent = toPercent(positions)
  const allIn = () => Object.values(positions).every((groups) => groups.every((units) => units === 0))

  // The rod drop of a scram: every rod falls, whatever the lever and the selection say
  const drop = () => {
    lever = null
    tapped = null
    if (allIn()) return
    moving = ROD_GROUPS.filter(({ bank, group }) => (positions[bank][group] as number) > 0).map(
      ({ name }) => name,
    )
    for (const groups of Object.values(positions))
      for (const [i, units] of groups.entries()) groups[i] = Math.max(0, units - DROP_SPEED)
    percent = toPercent(positions)
  }

  const speedOf = ({ bank }: RodGroup) =>
    (isControlBank(bank) ? CONTROL_SPEED : SHUTDOWN_SPEED) * (fast ? FAST_FACTOR : 1)

  const moveTo = ({ bank, group, name }: RodGroup, to: number) => {
    if (to !== positions[bank][group]) moving.push(name)
    positions[bank][group] = to
  }

  // One engine step towards the end of the step a group has started, never beyond it
  const finish = (group: RodGroup) => {
    const from = positions[group.bank][group.group] as number
    const sign = heading.get(group.name) as number
    const round = sign > 0 ? Math.ceil : Math.floor
    const end = round(from / UNITS_PER_STEP) * UNITS_PER_STEP
    moveTo(group, from + sign * Math.min(speedOf(group), Math.abs(end - from)))
  }

  const driveGroup = (group: RodGroup, sign: number) => {
    // Rods reversed between two steps finish that step first
    if (midStep(group) && heading.get(group.name) !== sign) return finish(group)
    heading.set(group.name, sign)
    const from = positions[group.bank][group.group] as number
    moveTo(group, Math.min(TRAVEL, Math.max(0, from + sign * speedOf(group))))
  }

  const groupsFor = (direction: Direction, rodSelection: RodSelection) =>
    rodSelection === "sequence"
      ? sequenceBanks(positions, direction).flatMap((bank) => selected(bank))
      : selected(rodSelection)

  const blocked = (direction: Direction, plant: PlantState) =>
    direction === "out" && block(plant) !== undefined

  // A block that appears while the lever is held stops the rods. A latched lever lets go, so that they never
  // start again on their own
  const heldGroups = (plant: PlantState): RodGroup[] => {
    if (lever === null || selection === null) return []
    if (!blocked(lever, plant)) return groupsFor(lever, selection)
    if (latching) stop()
    return []
  }

  // The rods of a press that was let go before the engine could answer it, unless a block has appeared
  const tappedGroups = (plant: PlantState): RodGroup[] => {
    if (tapped === null || lever !== null || blocked(tapped.direction, plant)) return []
    return groupsFor(tapped.direction, tapped.selection)
  }

  // The driven rods move on, and any other rods between two steps finish theirs
  const advance = (driven: readonly RodGroup[], direction: Direction | undefined) => {
    const sign = direction === "out" ? 1 : -1
    moving = []
    for (const group of ROD_GROUPS) {
      if (driven.includes(group)) driveGroup(group, sign)
      else if (midStep(group)) finish(group)
    }
    if (moving.length > 0) percent = toPercent(positions)
  }

  // One engine step of the lever, or of a press that was let go before this step
  const drive = (plant: PlantState) => {
    // Only one of the two has rods: a press counts as let go only once the lever is back
    const driven = [...heldGroups(plant), ...tappedGroups(plant)]
    const direction = lever ?? tapped?.direction
    tapped = null
    advance(driven, direction)
    // At the end of travel there is nothing left to drive
    if (latching && moving.length === 0) stop()
  }

  // Puts the lever in a direction, unless a withdrawal block refuses it
  const hold = (direction: Direction, rodSelection: RodSelection, plant: PlantState): Result => {
    pullingOut = direction === "out"
    const reason = direction === "out" ? block(plant) : undefined
    if (reason !== undefined) return refuse(reason)
    // Scrammed rods are already on their way in
    if (lever === direction || interlocks.scrammed()) return OK
    lever = direction
    tapped = { direction, selection: rodSelection }
    record(`Rods ${direction}: ${nameOf(rodSelection)}`)
    return OK
  }

  return {
    select: (next: RodSelection): Result => {
      if (!isSelection(next)) return refuse(`No rods called ${next}`)
      if (next === selection) return OK
      selection = next
      letGo()
      pullingOut = false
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
      if (!interlocks.scrammed()) return drive(plant)
      moving = []
      drop()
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
      movingOut: interlocks.scrammed() ? [] : moving.filter((name) => heading.get(name) === 1),
      nextGroup: nextGroup(positions, lever === "in"),
    }),
  }
}

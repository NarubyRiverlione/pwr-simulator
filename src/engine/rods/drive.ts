/**
 * The rod drive: the selection, the lever and the movement of the rods, with the withdrawal blocks
 * (ADR 0007, 0008) and the rod drop of a scram. Insertion is never blocked. Nothing is selected until the operator selects it.
 * Rods come to rest on whole steps only: a step that has started is finished in the direction of travel, never undone.
 * A tap, a press shorter than 0.3 s, waits until its rods are at rest and then moves them one step, in the order made.
 */
import type { Bank, PlantState } from "../presets.ts"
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
import type { Positions, RodGroup, RodGroupName } from "./banks.ts"
import { nextGroup, sequenceBanks } from "./sequence.ts"
import type { Direction } from "./sequence.ts"

// How much quicker the rods move on the fast setting, a simulator convenience the plant does not have
export const FAST_FACTOR = 10

// "sequence", a bank such as "B" or a rod group such as "B1"
export type RodSelection = "sequence" | Bank | RodGroupName

// Units a dropping rod falls in one engine step: full travel in 2.4 s (A)
const DROP_SPEED = TRAVEL / 24

// A press let go within fewer engine steps than this is a tap: 0.3 s of plant time (A)
const TAP_STEPS = 3

const STOPPED = "WITHDRAWAL BLOCKED: "
export const COLD_BLOCK = `${STOPPED}COOLANT BELOW ${LIMITS.coolantCold.at} °C`
export const SHUTDOWN_BLOCK = "CONTROL BANKS BLOCKED: SHUTDOWN BANKS NOT OUT"
export const PERIOD_BLOCK = `${STOPPED}PERIOD SHORT`
export const SCRAM_BLOCK = `${STOPPED}SCRAM NOT RESET`
export const NOTHING_SELECTED = "NO RODS SELECTED"

type Result = { readonly ok: true } | { readonly ok: false; readonly reason: string }

const OK: Result = { ok: true }

const refuse = (reason: string): Result => ({ ok: false, reason })

// The status messages: the refusal first, then the blocks that stop every rod as one message, then the others.
// A refusal that one of the blocks already says is not shown a second time
export function statusMessages(refusal: string | null, stopping: string[], others: string[]): string[] {
  const causes = stopping.map((text) => text.slice(STOPPED.length))
  const joined = causes.length === 0 ? [] : [`${STOPPED}${causes.join(", ")}`]
  const first = refusal === null || stopping.includes(refusal) ? [] : [refusal]
  return [...new Set([...first, ...joined, ...others])]
}

// The end of the step that rods between two are on their way through, going in this direction
const stepEnd = (units: number, sign: number) => {
  return (sign > 0 ? Math.ceil : Math.floor)(units / UNITS_PER_STEP) * UNITS_PER_STEP
}

// The groups a single bank or group selection stands for; none for the sequence or an unknown name
function selected(selection: RodSelection): RodGroup[] {
  return ROD_GROUPS.filter(({ bank, name }) => bank === selection || name === selection)
}

// A command can come from outside the type check, so the name is checked at run time as well
const isSelection = (selection: RodSelection) =>
  selection === "sequence" || Object.keys(CLUSTERS).includes(selection) || selected(selection).length > 0

const nameOf = (selection: RodSelection) => (selection === "sequence" ? "rod sequence" : selection)

type Press = { readonly direction: Direction; readonly selection: RodSelection }

// The press on the lever: the engine steps it has been there, and whether it has yet to start a step of its own
type Held = Press & { age: number; owed: boolean }

// What a rod group is to do in this engine step: one step from rest, or move for as long as it is driven
type Order = { readonly direction: Direction; readonly oneStep: boolean; readonly held?: Held }

type Orders = Map<RodGroup, Order>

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

// All the rod drive reads of the plant
type RodConditions = Pick<PlantState, "coolantAverage">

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
  let lever: Held | null = null
  // The taps that have not started their step, oldest first
  let waiting: Press[] = []

  let moving: string[] = []
  let fast = false
  let latching = false
  // The direction each rod group last moved in, which is where a step it has started ends
  const heading = new Map<string, number>()
  // Who keeps the lever on out, whether or not the rods may follow: the operator's hand, or the latch once let go
  let pull: "held" | "latched" | null = null

  // The blocks that stop every rod
  const general = (plant: RodConditions, shortPeriod: boolean): string[] => [
    ...(interlocks.scrammed() ? [SCRAM_BLOCK] : []),
    ...(coldBlocks(plant.coolantAverage) ? [COLD_BLOCK] : []),
    ...(shortPeriod ? [PERIOD_BLOCK] : []),
  ]

  // Why the selected rods cannot be withdrawn, or nothing if they can; only asked with rods selected
  const block = (rodSelection: RodSelection, plant: RodConditions): string | undefined => {
    const stopped = general(plant, shortPeriodBlocks(interlocks.period()))[0]
    if (stopped !== undefined) return stopped
    const control = rodSelection === "sequence" || selected(rodSelection).some((g) => isControlBank(g.bank))
    return control && !shutdownBanksOut(positions) ? SHUTDOWN_BLOCK : undefined
  }

  // A group that has not moved yet is where its preset put it, with no step started
  const midStep = ({ bank, group, name }: RodGroup) =>
    heading.has(name) && (positions[bank][group] as number) % UNITS_PER_STEP !== 0

  // The lever springs back: a press that has not started its step yet waits as a tap
  const spring = () => {
    if (lever?.owed) waiting.push({ direction: lever.direction, selection: lever.selection })
    lever = null
  }

  // Rods between two steps are still on their way, the others have come to rest
  const letGo = () => {
    spring()
    moving = ROD_GROUPS.filter((group) => midStep(group) && moving.includes(group.name)).map(
      ({ name }) => name,
    )
  }

  const disengage = (): Result => {
    letGo()
    pull = null
    return OK
  }

  // Releases the lever and clears the waiting taps, leaving no tap behind. A latched pull ends with it, but a
  // lever the operator still holds on out stays a pull, for the coolant cold alarm
  const takeLever = () => {
    waiting = []
    lever = null
    if (pull === "latched") pull = null
  }

  const stop = (): Result => {
    takeLever()
    return disengage()
  }

  let percent = toPercent(positions)
  const allIn = () => Object.values(positions).every((groups) => groups.every((units) => units === 0))

  // The rod drop of a scram: every rod falls, whatever the lever and the selection say
  const drop = () => {
    takeLever()
    if (allIn()) return
    moving = ROD_GROUPS.filter(({ bank, group }) => (positions[bank][group] as number) > 0).map(
      ({ name }) => name,
    )
    for (const groups of Object.values(positions))
      for (const [i, units] of groups.entries()) groups[i] = Math.max(0, units - DROP_SPEED)
    percent = toPercent(positions)
  }

  const speedOf = ({ bank }: RodGroup) => {
    return (isControlBank(bank) ? CONTROL_SPEED : SHUTDOWN_SPEED) * (fast ? FAST_FACTOR : 1)
  }

  const moveTo = ({ bank, group, name }: RodGroup, to: number) => {
    if (to !== positions[bank][group]) moving.push(name)
    positions[bank][group] = to
  }

  // One engine step towards the end of the step a group has started, never beyond it
  const finish = (group: RodGroup) => {
    const from = positions[group.bank][group.group] as number
    const sign = heading.get(group.name) as number
    const end = stepEnd(from, sign)
    moveTo(group, from + sign * Math.min(speedOf(group), Math.abs(end - from)))
  }

  // Whether the move started a step, not only went on with one already started
  const driveGroup = (group: RodGroup, { direction, oneStep }: Order): boolean => {
    const sign = direction === "out" ? 1 : -1
    const started = midStep(group)
    // Rods reversed between two steps finish that step first
    if (started && heading.get(group.name) !== sign) {
      finish(group)
      return false
    }
    heading.set(group.name, sign)
    const from = positions[group.bank][group.group] as number
    const distance = oneStep ? Math.min(speedOf(group), UNITS_PER_STEP) : speedOf(group)
    const to = Math.min(TRAVEL, Math.max(0, from + sign * distance))
    moveTo(group, to)
    if (!started) return to !== from
    return (to - stepEnd(from, sign)) * sign > 0
  }

  const groupsFor = ({ direction, selection }: Press) =>
    selection === "sequence"
      ? sequenceBanks(positions, direction).flatMap((bank) => selected(bank))
      : selected(selection)

  // No control bank starts out in the engine step that takes a shutdown bank in
  const blocked = ({ direction, selection }: Press, plant: RodConditions, orders: Orders) =>
    direction === "out" &&
    (block(selection, plant) !== undefined ||
      (groupsFor({ direction, selection }).some((g) => isControlBank(g.bank)) &&
        [...orders].some(([g, order]) => order.direction === "in" && !isControlBank(g.bank))))

  const canMove = (groups: readonly RodGroup[], direction: Direction) =>
    groups.some(({ bank, group }) => positions[bank][group] !== (direction === "out" ? TRAVEL : 0))

  // Starts the waiting taps whose rods are at rest and not claimed by an earlier one. A tap that a block applies
  // to, or that cannot move its rods, is gone
  const startTaps = (plant: RodConditions, orders: Orders): Set<RodGroup> => {
    const claimed = new Set<RodGroup>()
    waiting = waiting.filter((tap) => {
      const groups = groupsFor(tap)
      if (blocked(tap, plant, orders) || !canMove(groups, tap.direction)) return false
      const ready = groups.every((group) => !claimed.has(group) && !midStep(group))
      for (const group of groups) claimed.add(group)
      if (ready) for (const group of groups) orders.set(group, { direction: tap.direction, oneStep: true })
      return !ready
    })
    return claimed
  }

  // A latched lever lets go, so that the rods never start again on their own. A held one no longer owes its step
  const stopAtBlock = (held: Held) => {
    if (latching) disengage()
    else held.owed = false
  }

  // A press that may still be a tap waits, unless it owes its one step and its rods are at rest and can move
  const mustWait = (held: Held, groups: readonly RodGroup[], young: boolean) =>
    young && !(held.owed && canMove(groups, held.direction) && !groups.some(midStep))

  // The lever's share of one engine step, behind the waiting taps. Until the press is too long for a tap, it
  // starts no more than its one step. A latched lever is no tap and runs at once
  const driveLever = (held: Held, plant: RodConditions, claimed: Set<RodGroup>, orders: Orders) => {
    const young = !latching && held.age < TAP_STEPS
    held.age += 1
    if (blocked(held, plant, orders)) return stopAtBlock(held)
    const groups = groupsFor(held)
    if (groups.some((group) => claimed.has(group))) return
    if (mustWait(held, groups, young)) return
    for (const group of groups) orders.set(group, { direction: held.direction, oneStep: young, held })
  }

  // A driven group moves on, any other between two steps finishes its step
  const advanceGroup = (group: RodGroup, order: Order | undefined) => {
    if (order === undefined) {
      if (midStep(group)) finish(group)
      return
    }
    // A step the lever has started is the one its press owed
    if (driveGroup(group, order) && order.held !== undefined) order.held.owed = false
  }

  // The driven rods move on, and any other rods between two steps finish theirs
  const advance = (orders: Orders) => {
    moving = []
    for (const group of ROD_GROUPS) advanceGroup(group, orders.get(group))
    if (moving.length > 0) percent = toPercent(positions)
  }

  // One engine step of the waiting taps and the lever
  const drive = (plant: RodConditions) => {
    const engaged = lever !== null
    const orders: Orders = new Map()
    const claimed = startTaps(plant, orders)
    if (lever !== null) driveLever(lever, plant, claimed, orders)
    advance(orders)
    // At the end of travel there is nothing left to drive
    if (latching && engaged && moving.length === 0) disengage()
  }

  // Whether the lever is there already; scrammed rods are already on their way in
  const nothingToPush = (direction: Direction) => lever?.direction === direction || interlocks.scrammed()

  // Puts the lever in a direction, unless a withdrawal block refuses it
  const hold = (direction: Direction, rodSelection: RodSelection, plant: RodConditions): Result => {
    pull = direction === "out" ? "held" : null
    const reason = direction === "out" ? block(rodSelection, plant) : undefined
    if (reason !== undefined) return refuse(reason)
    if (nothingToPush(direction)) return OK
    // A lever pushed straight across has been let go on the way
    spring()
    lever = { direction, selection: rodSelection, age: 0, owed: !latching }
    record(`Rods ${direction}: ${nameOf(rodSelection)}`)
    return OK
  }

  const pressesLatchedAgain = (direction: Direction) => latching && lever?.direction === direction

  return {
    select: (next: RodSelection): Result => {
      if (!isSelection(next)) return refuse(`No rods called ${next}`)
      if (next === selection) return OK
      selection = next
      return disengage()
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
      return on ? disengage() : stop()
    },
    stop,
    move: (direction: Direction, plant: RodConditions): Result => {
      if (direction !== "in" && direction !== "out") return refuse(`No lever direction ${direction}`)
      if (selection === null) return refuse(NOTHING_SELECTED)
      // Pressing a latched lever again stops the rods
      if (pressesLatchedAgain(direction)) return stop()
      return hold(direction, selection, plant)
    },
    // Letting go of a latched lever leaves it where it is
    release: (): Result => {
      if (!latching || lever === null) return disengage()
      pull = lever.direction === "out" ? "latched" : null
      return OK
    },
    // Whether the lever is on out, held or latched
    pullingOut: () => pull !== null,
    allIn,
    // A scram takes the lever at once, as it may be reset before the next engine step
    takeLever,
    step: (plant: RodConditions) => {
      if (!interlocks.scrammed()) return drive(plant)
      moving = []
      drop()
    },
    // The withdrawal blocks that stand now, whatever is selected, with the last refusal and the blocks of others
    status: (plant: RodConditions, refusal: string | null, others: string[]): string[] =>
      statusMessages(refusal, general(plant, interlocks.shortPeriodShown()), [
        ...(shutdownBanksOut(positions) ? [] : [SHUTDOWN_BLOCK]),
        ...others,
      ]),
    // Rebuilt only when rods move, as every step asks for it
    positions: () => percent,
    snapshot: (): RodSnapshot => ({
      rods: percent,
      rodSelection: selection,
      lever: interlocks.scrammed() ? null : (lever?.direction ?? null),
      fastRods: fast,
      latching,
      moving,
      movingOut: interlocks.scrammed() ? [] : moving.filter((name) => heading.get(name) === 1),
      nextGroup: nextGroup(positions, lever?.direction === "in"),
    }),
  }
}

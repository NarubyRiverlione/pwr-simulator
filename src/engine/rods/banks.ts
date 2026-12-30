/**
 * The rod banks and their groups, and the units rod positions are counted in.
 * Positions are whole units of 1/75 step, so that both rod speeds move a whole number of units in every
 * engine step and positions stay exact. Sources: docs/research/rod-banks.md, docs/research/reference-plant.md.
 */
import type { Bank, PlantState } from "../presets.ts"

export const CONTROL_BANKS = ["A", "B", "C", "D"] as const satisfies readonly Bank[]

export const SHUTDOWN_BANKS = ["SA", "SB", "SC", "SD", "SE"] as const satisfies readonly Bank[]

// Clusters per rod group; SC, SD and SE are a single group
export const CLUSTERS: Readonly<Record<Bank, readonly number[]>> = {
  A: [2, 2],
  B: [4, 4],
  C: [4, 4],
  D: [2, 3],
  SA: [4, 4],
  SB: [4, 4],
  SC: [4],
  SD: [4],
  SE: [4],
}

const BANKS = Object.keys(CLUSTERS) as Bank[]

export const UNITS_PER_STEP = 75

export const TRAVEL = 228 * UNITS_PER_STEP

// The next control bank joins when the one before is this far out: 100 steps of overlap
export const JOIN_WITHDRAWING = TRAVEL - 100 * UNITS_PER_STEP

// Inserting is the reverse
export const JOIN_INSERTING = TRAVEL - JOIN_WITHDRAWING

// Steps a minute turned into units per engine step of 0.1 s, so 600 engine steps a minute
const perEngineStep = (stepsPerMinute: number) => (stepsPerMinute * UNITS_PER_STEP) / 600

export const CONTROL_SPEED = perEngineStep(48)

export const SHUTDOWN_SPEED = perEngineStep(64)

export const isControlBank = (bank: Bank) => (CONTROL_BANKS as readonly Bank[]).includes(bank)

// Position of each group of each bank, in units withdrawn
export type Positions = Record<Bank, number[]>

// SC, SD and SE have no numbered group: their one group goes by the name of the bank
type SingleGroupBank = "SC" | "SD" | "SE"

export type RodGroupName = `${Exclude<Bank, SingleGroupBank>}${1 | 2}` | SingleGroupBank

export type RodGroup = { readonly bank: Bank; readonly group: number; readonly name: RodGroupName }

// Every rod group: a bank with one group goes by the name of the bank
export const ROD_GROUPS: readonly RodGroup[] = [...SHUTDOWN_BANKS, ...CONTROL_BANKS].flatMap((bank) =>
  CLUSTERS[bank].map((_, group) => ({
    bank,
    group,
    name: (CLUSTERS[bank].length === 1 ? bank : `${bank}${group + 1}`) as RodGroupName,
  })),
)

const convert = (rods: PlantState["rods"], change: (value: number) => number) =>
  Object.fromEntries(BANKS.map((bank) => [bank, rods[bank].map(change)])) as Positions

export const fromPercent = (rods: PlantState["rods"]) =>
  convert(rods, (percent) => Math.round((percent / 100) * TRAVEL))

// Every position on its nearest whole step
export const wholeSteps = (positions: Positions) =>
  convert(positions, (units) => Math.round(units / UNITS_PER_STEP) * UNITS_PER_STEP)

export const toPercent = (positions: Positions) => convert(positions, (units) => (units / TRAVEL) * 100)

export const fullyOut = (positions: Positions, bank: Bank) =>
  positions[bank].every((units) => units === TRAVEL)

export const shutdownBanksOut = (positions: Positions) =>
  SHUTDOWN_BANKS.every((bank) => fullyOut(positions, bank))

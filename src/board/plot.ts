/**
 * The sums of the 1/M plot: where a point belongs and where the line through the last two points reaches zero. The
 * board only divides count rates it shows and draws a line; it works out nothing about the core (ADR 0001).
 */
import { CONTROL_BANKS } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"

export type Axis = "rods" | "boron"

// A count rate taken at a position: steps of the control banks, or ppm
export type PlotPoint = { readonly x: number; readonly count: number }

// Steps of travel of a rod
const BANK_STEPS = 228

export const ALL_BANK_STEPS = CONTROL_BANKS.length * BANK_STEPS

export const AXIS_UNITS: Readonly<Record<Axis, string>> = { rods: "steps", boron: "ppm" }

// Percent withdrawn of each control bank: the mean of its groups
export const bankPercents = (rods: Snapshot["rods"]) =>
  CONTROL_BANKS.map((bank) => {
    const groups = rods[bank]
    return [bank, groups.reduce((sum, percent) => sum + percent, 0) / groups.length] as const
  })

// The summed steps of banks A to D
export const controlSteps = (rods: Snapshot["rods"]) =>
  bankPercents(rods).reduce((sum, [, percent]) => sum + (percent / 100) * BANK_STEPS, 0)

export const positionOf = (axis: Axis, { rods, boron }: Pick<Snapshot, "rods" | "boron">) =>
  axis === "rods" ? controlSteps(rods) : boron

// The count rate of the first point divided by this one's
export const inverseM = (points: readonly PlotPoint[], point: PlotPoint) =>
  (points[0] as PlotPoint).count / point.count

/**
 * Where the line through the last two points reaches zero, in steps or ppm. Null with fewer than two points, or when
 * the line never gets there: 1/M has to fall as rods come out, or as the boron goes down.
 */
export function predictCritical(axis: Axis, points: readonly PlotPoint[]): number | null {
  const [before, last] = points.slice(-2)
  if (before === undefined || last === undefined) return null
  const slope = (inverseM(points, last) - inverseM(points, before)) / (last.x - before.x)
  // Two points at one position have no line, and a level one never reaches zero
  if (!Number.isFinite(slope) || (axis === "rods" ? slope >= 0 : slope <= 0)) return null
  return last.x - inverseM(points, last) / slope
}

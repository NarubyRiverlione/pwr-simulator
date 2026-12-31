/**
 * How far the coolant average is above the reference temperature, in K and as the board writes it: with its sign.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed } from "./format.ts"

type Temperatures = Pick<Snapshot, "coolantAverage" | "referenceTemperature">

export function referenceDifference({ coolantAverage, referenceTemperature }: Temperatures) {
  const difference = coolantAverage - referenceTemperature
  const text = formatFixed(difference, 1)
  return { difference, text: `${Number(text) > 0 ? "+" : ""}${text} K` }
}

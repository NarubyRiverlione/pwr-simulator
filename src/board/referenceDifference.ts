/**
 * How far the coolant average is above the reference temperature, in K and as the board writes it: with its sign. And
 * whether the warning about it stands, by the engine: it knows when the difference says something.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed } from "./format.ts"

type Temperatures = Pick<Snapshot, "coolantAverage" | "referenceTemperature">

export function referenceDifference({ coolantAverage, referenceTemperature }: Temperatures) {
  const difference = coolantAverage - referenceTemperature
  const text = formatFixed(difference, 1)
  return { difference, text: `${Number(text) > 0 ? "+" : ""}${text} K` }
}

export const offProgramme = ({ alarms }: Pick<Snapshot, "alarms">) =>
  alarms.some(({ id, state }) => id === "off-programme" && state !== "cleared")

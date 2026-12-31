/**
 * How far the coolant average is above the reference temperature, with a yellow zone beyond the band of its warning. The
 * same reading on the reference temperature plate of the generator and on the bypass plate, which opens on it.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed } from "./format.ts"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

export function DifferenceReading({ snapshot }: { snapshot: Snapshot }) {
  const { referenceTemperature, coolantAverage, coolantProgramme } = snapshot
  const difference = coolantAverage - referenceTemperature
  const text = formatFixed(difference, 1)
  const zones = (["below", "above"] as const).map((side) => ({
    gauge: "temperatureDifference" as const,
    level: "alarm" as const,
    side,
    at: side === "below" ? -coolantProgramme.band : coolantProgramme.band,
  }))
  return (
    <Reading name="Difference" value={`${Number(text) > 0 ? "+" : ""}${text} K`}>
      <Scale gauge="temperatureDifference" value={difference} limits={zones} />
    </Reading>
  )
}

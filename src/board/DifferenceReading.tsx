/**
 * How far the coolant average is above the reference temperature, with a yellow zone beyond the band of its warning. The
 * same reading on the reference temperature plate of the generator and on the bypass plate, which opens on it.
 */
import type { Snapshot } from "../engine/index.ts"
import { Reading } from "./Reading.tsx"
import { referenceDifference } from "./referenceDifference.ts"
import { Scale } from "./Scale.tsx"

export function DifferenceReading({ snapshot }: { snapshot: Snapshot }) {
  const { coolantProgramme } = snapshot
  const { difference, text } = referenceDifference(snapshot)
  const zones = (["below", "above"] as const).map((side) => ({
    gauge: "temperatureDifference" as const,
    level: "alarm" as const,
    side,
    at: side === "below" ? -coolantProgramme.band : coolantProgramme.band,
  }))
  return (
    <Reading name="Difference" value={text}>
      <Scale gauge="temperatureDifference" value={difference} limits={zones} />
    </Reading>
  )
}

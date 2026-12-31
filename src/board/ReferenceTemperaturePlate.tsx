/**
 * The reference temperature (ADR 0022): the diagram of the programme and beside it the reference, the coolant average and
 * how far that is off, with a yellow zone beyond the band. Following the line is the main work while loading.
 */
import type { Snapshot } from "../engine/index.ts"
import { CoolantProgrammeDiagram } from "./CoolantProgrammeDiagram.tsx"
import { formatFixed, formatTemperature } from "./format.ts"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

export function ReferenceTemperaturePlate({ snapshot }: { snapshot: Snapshot }) {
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
    <section aria-label="Reference temperature" className="plate reference-temperature">
      <h2>Reference temperature</h2>
      <div className="programme-row">
        <CoolantProgrammeDiagram snapshot={snapshot} />
        <div className="readings stacked">
          <Reading name="Reference temperature" value={formatTemperature(referenceTemperature)} />
          <Reading name="Coolant average" value={formatTemperature(coolantAverage)} />
          <Reading name="Difference" value={`${Number(text) > 0 ? "+" : ""}${text} K`}>
            <Scale gauge="temperatureDifference" value={difference} limits={zones} />
          </Reading>
        </div>
      </div>
    </section>
  )
}

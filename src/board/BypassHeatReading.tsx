/**
 * The heat to the steam generators against the bypass limit. The scale is yellow from where the heat is near the
 * limit and red from the limit, both as they are now. What the turbine takes moves both up by as much.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed } from "./format.ts"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

type Props = Pick<Snapshot, "steamGeneratorHeat" | "turbineHeat" | "bypassLimit" | "bypassHeatZones">

export function BypassHeatReading(props: Props) {
  const { steamGeneratorHeat, turbineHeat, bypassLimit, bypassHeatZones } = props
  return (
    <Reading name="Heat to steam generators" value={`${formatFixed(steamGeneratorHeat, 1)} %`}>
      <Scale
        gauge="bypassHeat"
        value={steamGeneratorHeat}
        limits={bypassHeatZones}
        limit={turbineHeat + bypassLimit}
      />
    </Reading>
  )
}

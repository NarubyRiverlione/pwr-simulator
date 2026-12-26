/**
 * The heat to the steam generators against the bypass limit, as on the reactor page and the secondary loop page. The
 * scale is yellow from where the heat is near the limit and red from the limit, both as they are now.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed } from "./format.ts"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

type Props = Pick<Snapshot, "steamGeneratorHeat" | "bypassLimit" | "bypassHeatZones">

export function BypassHeatReading({ steamGeneratorHeat, bypassLimit, bypassHeatZones }: Props) {
  return (
    <Reading name="Heat to steam generators" value={`${formatFixed(steamGeneratorHeat, 1)} %`}>
      <Scale gauge="bypassHeat" value={steamGeneratorHeat} limits={bypassHeatZones} limit={bypassLimit} />
    </Reading>
  )
}

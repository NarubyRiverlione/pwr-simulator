/**
 * The boron concentration on the reactor panel.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatBoron } from "./format.ts"
import { Reading } from "./Reading.tsx"

export function BoronReadings({ boron }: Pick<Snapshot, "boron">) {
  return (
    <section className="plate boron-readings">
      <h2>Boron</h2>
      <div className="readings">
        <Reading name="Boron concentration" value={formatBoron(boron)} />
      </div>
    </section>
  )
}

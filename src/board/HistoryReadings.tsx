/**
 * The power history on the reactor panel: what the reactor did before the session, fixed from its start. There is no
 * readout of xenon, as a control room has no meter for it (ADR 0018).
 */
import type { Snapshot } from "../engine/index.ts"
import { Reading } from "./Reading.tsx"

export function HistoryReadings({ history }: Pick<Snapshot, "history">) {
  return (
    <section aria-label="Power history" className="plate history-readings">
      <h2>Power history</h2>
      <div className="readings">
        <Reading name="Power before scram" value={history ? `${history.power} %` : "—"} />
        <Reading name="Hours since scram" value={history ? `${history.hours} h` : "—"} />
      </div>
    </section>
  )
}

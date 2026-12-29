/**
 * The power history on the reactor panel: what the reactor did before the session, fixed from its start. There is no
 * readout of xenon, as a control room has no meter for it (ADR 0018); its "?" opens what to expect.
 */
import type { Snapshot } from "../engine/index.ts"
import { Reading } from "./Reading.tsx"
import { ReferenceCard } from "./ReferenceCard.tsx"
import type { CardState } from "./ReferenceCard.tsx"

type Props = Pick<Snapshot, "history"> & CardState

export function HistoryReadings({ history, openCard, showCard }: Props) {
  return (
    <section aria-label="Power history" className="plate history-readings">
      <h2>Power history</h2>
      <ReferenceCard card="xenon" openCard={openCard} showCard={showCard} />
      <div className="readings">
        <Reading name="Power before scram" value={history ? `${history.power} %` : "—"} />
        <Reading name="Hours since scram" value={history ? `${history.hours} h` : "—"} />
      </div>
    </section>
  )
}

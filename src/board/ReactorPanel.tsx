/**
 * The reactor panel in three columns: the protections on the left, the neutron readings over the core display, or the
 * 1/M plot in its place, in the middle, and rod and boron control on the right. In a wide window the coolant readings,
 * the power history and the boron readings are side by side under the core display. In a narrow one the coolant and
 * boron readings are on the left and the power history is under the core display. The room on the left in a wide window
 * is kept for the reactor mode switch.
 * Temperature gauges follow later.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { BoronControl } from "./BoronControl.tsx"
import { BoronReadings } from "./BoronReadings.tsx"
import { CoreDisplay } from "./CoreDisplay.tsx"
import { HistoryReadings } from "./HistoryReadings.tsx"
import { CoolantReadings, NeutronReadings } from "./NeutronReadings.tsx"
import { PlotView } from "./PlotView.tsx"
import { Protections } from "./Protections.tsx"
import { ReferenceCard } from "./ReferenceCard.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { RodControl } from "./RodControl.tsx"
import type { PlotState } from "./usePlot.ts"
import { useWideScreen } from "./useWideScreen.ts"

type Props = CardState & { snapshot: Snapshot; send: (command: Command) => void; plot: PlotState }

type CoreProps = CardState & { snapshot: Snapshot; plot: PlotState; moving: Snapshot["moving"] }

// The core display, or the 1/M plot in its place
function CorePlate({ snapshot, plot, moving, openCard, showCard }: CoreProps) {
  return (
    <div className="plate core-plate">
      <h2>{plot.shown ? "1/M plot" : "Core display"}</h2>
      {plot.shown && <ReferenceCard card="inverse-m" openCard={openCard} showCard={showCard} />}
      <button type="button" className="game swap" onClick={() => plot.show(!plot.shown)}>
        {plot.shown ? "Show core" : "Show plot"}
      </button>
      {/* The plot lies over the hidden core display, so that the plate keeps its size */}
      <div className={plot.shown ? "core-slot plotting" : "core-slot"}>
        <CoreDisplay rods={snapshot.rods} moving={moving} movingOut={snapshot.movingOut} />
        {plot.shown && <PlotView {...snapshot} plot={plot} />}
      </div>
    </div>
  )
}

export function ReactorPanel({ snapshot, send, openCard, showCard, plot }: Props) {
  // A paused plant moves nothing
  const moving = snapshot.speed === 0 ? [] : snapshot.moving
  const wide = useWideScreen()
  const coolant = <CoolantReadings {...snapshot} />
  const boron = <BoronReadings {...snapshot} />
  const history = <HistoryReadings {...snapshot} openCard={openCard} showCard={showCard} />
  return (
    <div className={wide ? "reactor-columns wide" : "reactor-columns"}>
      <div className="side-column left">
        <Protections {...snapshot} send={send} openCard={openCard} showCard={showCard} />
        {!wide && (
          <>
            {boron}
            {coolant}
          </>
        )}
      </div>
      <div className="middle-column">
        <NeutronReadings {...snapshot} openCard={openCard} showCard={showCard} />
        <CorePlate snapshot={snapshot} plot={plot} moving={moving} openCard={openCard} showCard={showCard} />
        {!wide && history}
      </div>
      {wide && (
        <div className="coolant-row">
          {coolant}
          {history}
          {boron}
        </div>
      )}
      <div className="side-column right">
        <RodControl snapshot={snapshot} send={send} />
        <BoronControl {...snapshot} send={send} openCard={openCard} showCard={showCard} />
      </div>
    </div>
  )
}

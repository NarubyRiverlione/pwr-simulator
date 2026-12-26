/**
 * The reactor panel in three columns: the protections and boron readings on the left, the neutron readings over the
 * core display in the middle, and rod and boron control on the right. The coolant is under the core display in a wide
 * window and on the left in a narrow one. The room on the bypass is beside the coolant in a wide window and under rod
 * control in a narrow one, not on the left, which is kept for the reactor mode switch.
 * Temperature gauges follow later.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { BoronControl } from "./BoronControl.tsx"
import { BoronReadings } from "./BoronReadings.tsx"
import { BypassHeatReading } from "./BypassHeatReading.tsx"
import { CoreDisplay } from "./CoreDisplay.tsx"
import { CoolantReadings, NeutronReadings } from "./NeutronReadings.tsx"
import { Protections } from "./Protections.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { RodControl } from "./RodControl.tsx"
import { useWideScreen } from "./useWideScreen.ts"

type Props = CardState & { snapshot: Snapshot; send: (command: Command) => void }

export function ReactorPanel({ snapshot, send, openCard, showCard }: Props) {
  // A paused plant moves nothing
  const moving = snapshot.speed === 0 ? [] : snapshot.moving
  const wide = useWideScreen()
  const coolant = <CoolantReadings {...snapshot} />
  const room = (
    <section aria-label="Room on the bypass" className="plate">
      <h2>Room on the bypass</h2>
      <div className="readings">
        <BypassHeatReading {...snapshot} />
      </div>
    </section>
  )
  return (
    <div className={wide ? "reactor-columns wide" : "reactor-columns"}>
      <div className="side-column left">
        <Protections {...snapshot} send={send} openCard={openCard} showCard={showCard} />
        <BoronReadings {...snapshot} />
        {!wide && coolant}
      </div>
      <div className="middle-column">
        <NeutronReadings {...snapshot} openCard={openCard} showCard={showCard} />
        <div className="plate core-plate">
          <h2>Core display</h2>
          <CoreDisplay rods={snapshot.rods} moving={moving} movingOut={snapshot.movingOut} />
        </div>
      </div>
      {wide && (
        <div className="coolant-row">
          {coolant}
          {room}
        </div>
      )}
      <div className="side-column right">
        <RodControl snapshot={snapshot} send={send} />
        {!wide && room}
        <BoronControl {...snapshot} send={send} openCard={openCard} showCard={showCard} />
      </div>
    </div>
  )
}

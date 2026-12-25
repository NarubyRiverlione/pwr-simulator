/**
 * The reactor panel: neutron readings, the core display between the protections and rod control, and
 * boron control below them.
 * Temperature gauges follow later.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { BoronControl } from "./BoronControl.tsx"
import { CoreDisplay } from "./CoreDisplay.tsx"
import { NeutronReadings } from "./NeutronReadings.tsx"
import { Protections } from "./Protections.tsx"
import { RodControl } from "./RodControl.tsx"

export function ReactorPanel({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  // A paused plant moves nothing
  const moving = snapshot.speed === 0 ? [] : snapshot.moving
  return (
    <>
      <div className="wall reactor-wall">
        <NeutronReadings {...snapshot} />
      </div>
      <div className="core-row">
        <Protections {...snapshot} send={send} />
        <div className="plate core-plate">
          <h2>Core display</h2>
          <CoreDisplay rods={snapshot.rods} moving={moving} movingOut={snapshot.movingOut} />
        </div>
        <RodControl snapshot={snapshot} send={send} />
      </div>
      {/* The left of this row is kept for the 1/M plot */}
      <div className="boron-row">
        <BoronControl {...snapshot} send={send} />
      </div>
    </>
  )
}

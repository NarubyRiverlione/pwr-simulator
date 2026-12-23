/**
 * The reactor panel: neutron readings, the core display beside rod control, and the protections on the desk.
 * Temperature gauges follow later.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { CoreDisplay } from "./CoreDisplay.tsx"
import { NeutronReadings } from "./NeutronReadings.tsx"
import { Protections } from "./Protections.tsx"
import { RodControl } from "./RodControl.tsx"

export function ReactorPanel({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  // A paused plant moves nothing
  const moving = snapshot.speed === 0 ? [] : snapshot.moving
  return (
    <>
      <div className="wall">
        <NeutronReadings {...snapshot} />
      </div>
      <div className="core-row">
        <div className="plate">
          <h2>Core display</h2>
          <CoreDisplay rods={snapshot.rods} moving={moving} lever={snapshot.lever} />
        </div>
        <RodControl snapshot={snapshot} send={send} />
      </div>
      <div className="desk">
        <Protections {...snapshot} send={send} />
      </div>
    </>
  )
}

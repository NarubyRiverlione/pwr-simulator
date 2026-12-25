/**
 * The reactor panel in three columns: the protections, boron readings and coolant on the left, the neutron readings
 * over the core display in the middle, and rod and boron control on the right.
 * Temperature gauges follow later.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { BoronControl } from "./BoronControl.tsx"
import { BoronReadings } from "./BoronReadings.tsx"
import { CoreDisplay } from "./CoreDisplay.tsx"
import { CoolantReadings, NeutronReadings } from "./NeutronReadings.tsx"
import { Protections } from "./Protections.tsx"
import { RodControl } from "./RodControl.tsx"

export function ReactorPanel({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  // A paused plant moves nothing
  const moving = snapshot.speed === 0 ? [] : snapshot.moving
  return (
    <div className="reactor-columns">
      <div className="side-column left">
        <Protections {...snapshot} send={send} />
        <BoronReadings {...snapshot} />
        <CoolantReadings {...snapshot} />
      </div>
      <div className="middle-column">
        <NeutronReadings {...snapshot} />
        <div className="plate core-plate">
          <h2>Core display</h2>
          <CoreDisplay rods={snapshot.rods} moving={moving} movingOut={snapshot.movingOut} />
        </div>
      </div>
      <div className="side-column right">
        <RodControl snapshot={snapshot} send={send} />
        <BoronControl {...snapshot} send={send} />
      </div>
    </div>
  )
}

/**
 * The pressurizer on the primary loop panel: its readings for the wall, and pressure control and the valve lamps for the desk.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { CardDialog, CardToggle } from "./ReferenceCard.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { Scale } from "./Scale.tsx"

export function PressurizerReadings({ snapshot, openCard, showCard }: CardState & { snapshot: Snapshot }) {
  return (
    <section aria-label="Pressure" className="plate">
      <h2>Pressure</h2>
      <CardToggle card="heat-up" openCard={openCard} showCard={showCard} />
      <div className="readings">
        <Reading name="Primary pressure" value={`${snapshot.pressure.toFixed(1)} bar`}>
          <Scale gauge="pressure" value={snapshot.pressure} limits={snapshot.limits} />
        </Reading>
        <Reading name="Pressure setpoint" value={`${snapshot.pressureSetpoint.toFixed(1)} bar`} />
        <Reading name="Pressurizer level" value={`${snapshot.pressurizerLevel.toFixed(0)} %`} />
        <Reading name="Heater power" value={`${snapshot.heaters.toFixed(0)} kW`} />
        <Reading name="Spray" value={`${snapshot.spray.toFixed(0)} %`} />
      </div>
    </section>
  )
}

export function PressurizerControls({
  snapshot,
  send,
  openCard,
  showCard,
}: CardState & {
  snapshot: Snapshot
  send: (command: Command) => void
}) {
  return (
    <section aria-label="Pressurizer" className="plate">
      <h2>Pressurizer</h2>
      <div className="controls">
        <Lamp name="Pressure control lamp" lit={snapshot.pressureControl} state={["On", "Off"]} />
        <button type="button" onClick={() => send({ type: "switchPressureControl", on: true })}>
          Pressure control on
        </button>
        <button type="button" onClick={() => send({ type: "switchPressureControl", on: false })}>
          Pressure control off
        </button>
      </div>
      <div className="controls">
        <Lamp
          name="Pressurizer relief valve lamp"
          lit={snapshot.pressurizerReliefValvesOpen}
          state={["Pressurizer relief valves open", "Pressurizer relief valves shut"]}
        />
        <Lamp
          name="Pressurizer safety valve lamp"
          lit={snapshot.pressurizerSafetyValvesOpen}
          state={["Pressurizer safety valves open", "Pressurizer safety valves shut"]}
        />
      </div>
      <CardDialog card="heat-up" openCard={openCard} showCard={showCard} />
    </section>
  )
}

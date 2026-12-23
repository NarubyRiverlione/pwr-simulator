/**
 * The pressurizer on the primary loop panel: its readings for the wall, and pressure control and the valve lamps for the desk.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

export function PressurizerReadings({ snapshot }: { snapshot: Snapshot }) {
  return (
    <section aria-label="Pressure" className="plate">
      <h2>Pressure</h2>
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
}: {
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
          name="Relief valve lamp"
          lit={snapshot.reliefValvesOpen}
          state={["Relief valves open", "Relief valves shut"]}
        />
        <Lamp
          name="Safety valve lamp"
          lit={snapshot.safetyValvesOpen}
          state={["Safety valves open", "Safety valves shut"]}
        />
      </div>
    </section>
  )
}

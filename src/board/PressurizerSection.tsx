/**
 * The pressurizer on the primary loop panel: pressure, level, pressure control and the valve lamps.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

export function PressurizerSection({
  snapshot,
  send,
}: {
  snapshot: Snapshot
  send: (command: Command) => void
}) {
  return (
    <section aria-label="Pressurizer">
      <h2>Pressurizer</h2>
      <dl>
        <Reading name="Primary pressure" value={snapshot.pressure.toFixed(1)} unit="bar">
          <Scale gauge="pressure" value={snapshot.pressure} limits={snapshot.limits} />
        </Reading>
        <Reading name="Pressure setpoint" value={snapshot.pressureSetpoint.toFixed(1)} unit="bar" />
        <Reading name="Pressurizer level" value={snapshot.pressurizerLevel.toFixed(0)} unit="%" />
        <Reading name="Heater power" value={snapshot.heaters.toFixed(0)} unit="kW" />
        <Reading name="Spray" value={snapshot.spray.toFixed(0)} unit="%" />
      </dl>
      <Lamp name="Pressure control lamp" lit={snapshot.pressureControl} state={["On", "Off"]} />
      <button type="button" onClick={() => send({ type: "switchPressureControl", on: true })}>
        Pressure control on
      </button>
      <button type="button" onClick={() => send({ type: "switchPressureControl", on: false })}>
        Pressure control off
      </button>
      <p>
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
      </p>
    </section>
  )
}

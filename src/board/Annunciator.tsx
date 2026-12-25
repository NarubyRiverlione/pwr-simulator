/**
 * The annunciator on every page: a tile per alarm, foldable into two master lights, with the one acknowledge
 * button of the board. The lamp states come from the snapshot. It starts folded in a window narrower than 1600 px.
 */
import { useState } from "react"
import { ALARMS } from "../engine/index.ts"
import type { AlarmState, Command, Snapshot } from "../engine/index.ts"
import { isCritical } from "./alarmParts.ts"
import { useHorn } from "./useHorn.ts"

type Lamp = AlarmState | "off"

function lamp(name: string, state: Lamp, text: string, critical: boolean) {
  const className = critical ? `tile ${state} critical` : `tile ${state}`
  return (
    <li key={name} className={className} data-state={state} aria-label={`${text}: ${state}`}>
      {text}
    </li>
  )
}

// The window width at page load decides; no matchMedia means unfolded
const startsFolded = () => window.matchMedia?.("(width < 1600px)").matches ?? false

type Props = Pick<Snapshot, "alarms"> & { send: (command: Command) => void }

export function Annunciator({ alarms, send }: Props) {
  const [folded, setFolded] = useState(startsFolded)
  const has = (...states: AlarmState[]) => alarms.some((alarm) => states.includes(alarm.state))
  const hasCritical = (...states: AlarmState[]) =>
    alarms.some((alarm) => states.includes(alarm.state) && isCritical(alarm.id))
  useHorn(has("new"))

  const tiles = ALARMS.map(({ id, name }) => {
    const alarm = alarms.find((other) => other.id === id)
    const text = alarm?.cause === undefined ? name : `${name}: ${alarm.cause}`
    return lamp(name, alarm?.state ?? "off", text, isCritical(id))
  })
  // New or cleared waits for the operator; new or acknowledged still stands
  const unacknowledged: Lamp = has("new") ? "new" : has("cleared") ? "cleared" : "off"
  const active: Lamp = has("new", "acknowledged") ? "acknowledged" : "off"
  const masters = [
    lamp("unacknowledged", unacknowledged, "Unacknowledged", hasCritical("new", "cleared")),
    lamp("active", active, "Active", hasCritical("new", "acknowledged")),
  ]

  return (
    <section className="annunciator">
      <button type="button" aria-expanded={!folded} onClick={() => setFolded(!folded)}>
        Alarms
      </button>
      <ul aria-label="Annunciator">{folded ? masters : tiles}</ul>
      <button type="button" onClick={() => send({ type: "acknowledge" })}>
        Acknowledge
      </button>
    </section>
  )
}

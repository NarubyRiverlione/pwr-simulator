/**
 * The annunciator on every page: a tile per alarm, foldable into two master lights, with the one acknowledge
 * button of the board. The lamp states come from the snapshot.
 */
import { useState } from "react"
import { ALARMS } from "../engine/index.ts"
import type { AlarmState, Command, Snapshot } from "../engine/index.ts"
import { useHorn } from "./useHorn.ts"

type Lamp = AlarmState | "off"

function lamp(name: string, state: Lamp, text: string) {
  return (
    <li key={name} className={`tile ${state}`} data-state={state} aria-label={`${text}: ${state}`}>
      {text}
    </li>
  )
}

type Props = Pick<Snapshot, "alarms"> & { send: (command: Command) => void }

export function Annunciator({ alarms, send }: Props) {
  const [folded, setFolded] = useState(false)
  const has = (...states: AlarmState[]) => alarms.some((alarm) => states.includes(alarm.state))
  useHorn(has("new"))

  const tiles = ALARMS.map(({ id, name }) => {
    const alarm = alarms.find((other) => other.id === id)
    const text = alarm?.cause === undefined ? name : `${name}: ${alarm.cause}`
    return lamp(name, alarm?.state ?? "off", text)
  })
  // New or cleared waits for the operator; new or acknowledged still stands
  const unacknowledged: Lamp = has("new") ? "new" : has("cleared") ? "cleared" : "off"
  const active: Lamp = has("new", "acknowledged") ? "acknowledged" : "off"
  const masters = [lamp("unacknowledged", unacknowledged, "Unacknowledged"), lamp("active", active, "Active")]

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

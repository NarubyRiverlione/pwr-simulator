/**
 * The annunciator on every page: a row with a tile per red alarm, the "All" button and the one acknowledge button of
 * the board. "All" opens the yellow warnings over the page, a row per system, and is lit like a tile by the most
 * urgent of them. The end of a session closes the panel once. The lamp states come from the snapshot.
 */
import { useState } from "react"
import { ALARMS } from "../engine/index.ts"
import type { AlarmId, Command, Snapshot } from "../engine/index.ts"
import { isCritical, mostUrgent } from "./alarmParts.ts"
import { ALARM_TILES, SYSTEMS } from "./alarmTiles.ts"
import { PAGE_NAMES } from "./pages.ts"
import { useHorn } from "./useHorn.ts"

const RED = ALARMS.filter(({ id }) => isCritical(id))
const WARNINGS = ALARMS.filter(({ id }) => !isCritical(id))

type Props = Pick<Snapshot, "alarms"> & { ended: boolean; send: (command: Command) => void }

export function Annunciator({ alarms, ended, send }: Props) {
  const [open, setOpen] = useState(false)
  // Closed at the moment the session ends, so that it does not hide the end-of-session panel
  const [wasEnded, setWasEnded] = useState(ended)
  if (ended !== wasEnded) {
    setWasEnded(ended)
    if (ended) setOpen(false)
  }
  useHorn(alarms.some(({ state }) => state === "new"))
  const warned = mostUrgent(alarms.filter(({ id }) => !isCritical(id)))

  const tile = ({ id, name }: { id: AlarmId; name: string }) => {
    const alarm = alarms.find((other) => other.id === id)
    const state = alarm?.state ?? "off"
    const full = alarm?.cause === undefined ? name : `${name}: ${alarm.cause}`
    const className = isCritical(id) ? `tile ${state} critical` : `tile ${state}`
    return (
      <li key={id} className={className} data-state={state} title={full} aria-label={`${full}: ${state}`}>
        {ALARM_TILES[id].text}
      </li>
    )
  }

  return (
    <section className="annunciator">
      <ul aria-label="Alarms">{RED.map(tile)}</ul>
      <button
        type="button"
        className={`all ${warned}`}
        data-state={warned}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        All
      </button>
      <button type="button" onClick={() => send({ type: "acknowledge" })}>
        Acknowledge
      </button>
      {open && (
        <div className="warnings">
          {SYSTEMS.map((system) => (
            <div key={system}>
              <h2>{PAGE_NAMES[system]}</h2>
              <ul aria-label={`${PAGE_NAMES[system]} warnings`}>
                {WARNINGS.filter(({ id }) => ALARM_TILES[id].system === system).map(tile)}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

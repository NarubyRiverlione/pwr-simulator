/**
 * PROTOTYPE. What needs attention: which red limit the plant is heading for, the alarms with the serious ones first and
 * then in the order they came, and the last events.
 */
import { ALARMS } from "../../src/engine/index.ts"
import type { AlarmId, Snapshot } from "../../src/engine/index.ts"
import { isCritical } from "../../src/board/alarmParts.ts"
import { formatPlantTime } from "../../src/board/format.ts"
import { headings } from "./history.ts"
import type { Sample } from "./history.ts"

const nameOf = (id: AlarmId) => ALARMS.find((alarm) => alarm.id === id)?.name ?? id

// From the log, which has the times
function cameAt(log: Snapshot["log"], id: AlarmId): number {
  const name = `Alarm: ${nameOf(id)}`
  return (
    log.findLast(({ kind, text }) => (id === "scram" ? kind === "scram" : text.startsWith(name)))?.time ?? 0
  )
}

const STATES = { new: "New", acknowledged: "Seen", cleared: "Gone" } as const

type Props = { snapshot: Snapshot; samples: readonly Sample[]; acknowledge: () => void }

export function Alarms({ snapshot, samples, acknowledge }: Props) {
  const ahead = headings(snapshot, samples)
  const alarms = snapshot.alarms
    .map((alarm) => ({ ...alarm, time: cameAt(snapshot.log, alarm.id), critical: isCritical(alarm.id) }))
    .sort((a, b) => Number(b.critical) - Number(a.critical) || a.time - b.time)
  return (
    <section aria-label="Attention" className="attention">
      {ahead.map((limit) => (
        <div key={`${limit.key}${limit.side}`} role="status" className="ahead-of">
          <b>{limit.name}</b>
          <span>
            {limit.side} {limit.at} {limit.unit} in about
          </span>
          <strong>{Math.max(Math.round(limit.seconds / 5) * 5, 5)} s</strong>
          <small>at this rate</small>
        </div>
      ))}
      <header>
        <h2>Alarms</h2>
        <button
          type="button"
          disabled={alarms.every(({ state }) => state === "acknowledged")}
          onClick={acknowledge}
        >
          Acknowledge
        </button>
      </header>
      <ol className="alarms">
        {alarms.map((alarm) => (
          <li key={alarm.id} className={`${alarm.state}${alarm.critical ? " critical" : ""}`}>
            <i aria-hidden="true">{alarm.critical ? "■" : "▲"}</i>
            <span>
              {nameOf(alarm.id)}
              {alarm.cause && <em>Cause: {alarm.cause}</em>}
            </span>
            <small>
              {STATES[alarm.state]}
              <br />
              {formatPlantTime(alarm.time)}
            </small>
          </li>
        ))}
        {alarms.length === 0 && <li className="quiet">Nothing needs attention</li>}
      </ol>
      <h2>Events</h2>
      <ol className="events">
        {snapshot.log
          .slice(-40)
          .toReversed()
          .map((entry, index) => (
            <li key={`${entry.time}${index}`} className={entry.kind}>
              <time>{formatPlantTime(entry.time)}</time> {entry.text}
            </li>
          ))}
      </ol>
    </section>
  )
}

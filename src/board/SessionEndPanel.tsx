/**
 * The end of a session: a panel across the middle of the board naming the limit, the plant time and the value
 * reached, with the last log entries (ADR 0007). Folded away it leaves a one-line bar. The board unmounts it with the
 * new session, so a later end opens it unfolded.
 */
import { useState } from "react"
import { NO_XENON } from "../drawStart.ts"
import { formatLimitValue, PRESET_NAMES, SESSION_LIMITS, takesHistory } from "../engine/index.ts"
import type { Command, PresetId, SessionEnd, Snapshot } from "../engine/index.ts"
import { formatPlantTime } from "./format.ts"
import { OFFERED_PRESETS } from "./offeredPresets.ts"

const ENTRIES = 10

type Props = { end: SessionEnd; snapshot: Snapshot; send: (command: Command) => void }

export function SessionEndPanel({ end, snapshot, send }: Props) {
  const [folded, setFolded] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const { name } = SESSION_LIMITS[end.limit]
  const load = (preset: PresetId) => send({ type: "loadPreset", preset })
  // The same start again, so the history is kept, and so is having none, and the speed offset
  const restart = () => {
    const { preset, history, speedOffset } = snapshot
    const past = history ? { history } : takesHistory(preset) && NO_XENON
    send({ type: "loadPreset", preset, ...past, speedOffset })
  }

  if (folded)
    return (
      <button
        type="button"
        className="session-end-bar"
        aria-expanded={false}
        onClick={() => setFolded(false)}
      >
        Session ended: {name}
      </button>
    )

  return (
    <section className="plate session-end" aria-labelledby="session-end-title">
      <button type="button" className="fold" aria-expanded onClick={() => setFolded(true)}>
        Fold away
      </button>
      <h2 id="session-end-title">
        {name} at <span className="lcd">{formatPlantTime(end.time)}</span>:{" "}
        <span className="lcd">{formatLimitValue(end.limit, end.value)}</span>
      </h2>
      <ol aria-label="Last log entries">
        {snapshot.log.slice(-ENTRIES).map((entry, index) => (
          <li key={index}>
            {formatPlantTime(entry.time)} {entry.text}
          </li>
        ))}
      </ol>
      <div className="controls">
        <button type="button" onClick={restart}>
          Restart this preset
        </button>
        <button type="button" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
          Choose another
        </button>
      </div>
      {choosing && (
        <div className="controls">
          {OFFERED_PRESETS.filter((preset) => preset !== snapshot.preset).map((preset) => (
            <button key={preset} type="button" onClick={() => load(preset)}>
              Load {PRESET_NAMES[preset]}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

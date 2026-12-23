/**
 * The header shown on every page, with the annunciator and the SCRAM button.
 */
import { PLAYBACK_SPEEDS, PRESET_NAMES } from "../engine/index.ts"
import type { Command, PresetId, Snapshot } from "../engine/index.ts"
import { Annunciator } from "./Annunciator.tsx"
import { formatPlantTime } from "./format.ts"
import { goTo, PAGE_NAMES } from "./pages.ts"
import type { Page } from "./pages.ts"
import { StatusLcd } from "./StatusLcd.tsx"

type Props = {
  snapshot: Snapshot
  send: (command: Command) => void
  page: Page
  logOpen: boolean
  toggleLog: () => void
}

export function Header({ snapshot, send, page, logOpen, toggleLog }: Props) {
  return (
    <header>
      <button type="button" onClick={() => goTo("overview")}>
        Plant overview
      </button>
      <nav aria-label="Breadcrumb">
        {page === "overview" ? PAGE_NAMES.overview : `${PAGE_NAMES.overview} › ${PAGE_NAMES[page]}`}
      </nav>
      <StatusLcd status={snapshot.status} />
      <output aria-label="Plant time">{formatPlantTime(snapshot.plantTime)}</output>
      <fieldset>
        <legend>Playback speed</legend>
        {PLAYBACK_SPEEDS.map((speed) => (
          <button
            key={speed}
            type="button"
            aria-pressed={snapshot.speed === speed}
            onClick={() => send({ type: "setSpeed", speed })}
          >
            {speed === 0 ? "Pause" : `${speed}×`}
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>Preset</legend>
        {Object.entries(PRESET_NAMES).map(([preset, name]) => (
          <button
            key={preset}
            type="button"
            aria-pressed={snapshot.preset === preset}
            onClick={() => send({ type: "loadPreset", preset: preset as PresetId })}
          >
            {name}
          </button>
        ))}
      </fieldset>
      <button type="button" aria-expanded={logOpen} onClick={toggleLog}>
        Event log
      </button>
      <button type="button" className="scram" onClick={() => send({ type: "scram" })}>
        SCRAM
      </button>
      <Annunciator alarms={snapshot.alarms} send={send} />
    </header>
  )
}

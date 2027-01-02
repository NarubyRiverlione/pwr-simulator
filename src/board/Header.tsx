/**
 * The header shown on every page, with the annunciator and the SCRAM button.
 */
import { PLAYBACK_SPEEDS } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"
import { Annunciator } from "./Annunciator.tsx"
import { CoveredButton } from "./CoveredButton.tsx"
import { formatPeriod, formatPlantTime, formatReactivityTenths } from "./format.ts"
import { goTo, PAGE_NAMES } from "./pages.ts"
import type { Page } from "./pages.ts"
import { PROCEDURE_BUTTON } from "./ProcedurePanel.tsx"
import { StatusLcd } from "./StatusLcd.tsx"

// The buttons to the overviews; the one shown is lit
const OVERVIEWS = [
  ["primary-overview", "Primary"],
  ["secondary-overview", "Secondary"],
] as const

// A value with its symbol beside it, to save room; the full term names it. Not as on the reactor page, so each is found
function HeaderReading(props: { symbol: string; term: string; name: string; value: string }) {
  return (
    <div title={props.term}>
      <span aria-hidden="true">{props.symbol}</span>
      <output aria-label={props.name} className="lcd">
        {props.value}
      </output>
    </div>
  )
}

type Props = {
  snapshot: Snapshot
  send: (command: Command) => void
  page: Page
  logOpen: boolean
  toggleLog: () => void
  procedureOpen: boolean
  toggleProcedure: () => void
  onBackToMain?: (() => void) | undefined
}

export function Header(props: Props) {
  const { snapshot, send, page, logOpen, toggleLog, procedureOpen, toggleProcedure } = props
  return (
    <header>
      <div className="overview-buttons">
        {OVERVIEWS.map(([overview, name]) => (
          <button
            key={overview}
            type="button"
            className="game"
            aria-pressed={page === overview}
            onClick={() => goTo(overview)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="page-title">
        <h1>{PAGE_NAMES[page]}</h1>
        <small title="Version and commit of this build">{__BUILD__}</small>
      </div>
      <StatusLcd status={snapshot.status} />
      <output aria-label="Plant time">{formatPlantTime(snapshot.plantTime)}</output>
      <div className="playback">
        <fieldset>
          <legend>Playback speed</legend>
          {PLAYBACK_SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              // Red once pushed: a paused plant must not pass for a running one
              className={speed === 0 ? "game critical" : "game"}
              aria-pressed={snapshot.speed === speed}
              onClick={() => send({ type: "setSpeed", speed })}
            >
              {speed === 0 ? "Pause" : `${speed}×`}
            </button>
          ))}
        </fieldset>
        <div className="header-readings">
          <HeaderReading
            symbol="ρ"
            term="Reactivity"
            name="Current reactivity"
            value={formatReactivityTenths(snapshot.reactivity)}
          />
          <HeaderReading
            symbol="T"
            term="Reactor period"
            name="Current reactor period"
            value={formatPeriod(snapshot.period)}
          />
        </div>
      </div>
      <button type="button" className="game" onClick={props.onBackToMain}>
        Back to main
      </button>
      <div className="side-buttons">
        <button
          type="button"
          className="game"
          id={PROCEDURE_BUTTON}
          aria-expanded={procedureOpen}
          onClick={toggleProcedure}
        >
          Procedure
        </button>
        <button type="button" className="game" aria-expanded={logOpen} onClick={toggleLog}>
          Event log
        </button>
      </div>
      <CoveredButton className="scram" hazard onClick={() => send({ type: "scram" })}>
        SCRAM
      </CoveredButton>
      <Annunciator alarms={snapshot.alarms} ended={snapshot.end !== null} send={send} />
    </header>
  )
}

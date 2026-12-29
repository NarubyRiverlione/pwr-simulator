/**
 * The operator board. It only reads snapshots and sends commands; it calculates no physics (ADR 0001).
 * The primary overview is the start page.
 */
import { useCallback, useState } from "react"
import type { Command, Snapshot } from "../engine/index.ts"
import { formatPlantTime } from "./format.ts"
import { Header } from "./Header.tsx"
import { ReactorPanel } from "./ReactorPanel.tsx"
import { shortcutOf, usePage } from "./pages.ts"
import { PrimaryLoopPanel } from "./PrimaryLoopPanel.tsx"
import { PrimaryOverview } from "./PrimaryOverview.tsx"
import { ProcedurePanel } from "./ProcedurePanel.tsx"
import { SecondaryLoopPanel } from "./SecondaryLoopPanel.tsx"
import { SecondaryOverview } from "./SecondaryOverview.tsx"
import { SteamGenerationPanel } from "./SteamGenerationPanel.tsx"
import { SessionEndPanel } from "./SessionEndPanel.tsx"
import { useOpenCard } from "./useOpenCard.ts"
import { usePlot } from "./usePlot.ts"
import { useProcedure } from "./useProcedure.ts"
import "./board.css"

export function Board({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  const page = usePage()
  const [logOpen, setLogOpen] = useState(false)
  // Counts preset loads, so the reactor panel starts afresh and forgets a half-made selection
  const [loads, setLoads] = useState(0)
  const [openCard, showCard] = useOpenCard(page)
  const procedure = useProcedure(snapshot.preset)
  const { load } = procedure
  const plot = usePlot()
  const { clear } = plot
  const dispatch = useCallback(
    (command: Command) => {
      if (command.type === "loadPreset") {
        setLoads((count) => count + 1)
        load(command.preset)
        clear()
      }
      send(command)
    },
    [send, load, clear],
  )
  return (
    <>
      <Header
        snapshot={snapshot}
        send={dispatch}
        page={page}
        logOpen={logOpen}
        toggleLog={() => setLogOpen(!logOpen)}
        procedureOpen={procedure.open}
        toggleProcedure={() => procedure.setOpen(!procedure.open)}
      />
      <div className={procedure.open ? "workspace docked" : "workspace"}>
        <main>
          <kbd className="page-key" title="Keyboard shortcut of this page">
            {shortcutOf(page)}
          </kbd>
          {snapshot.end && <SessionEndPanel end={snapshot.end} snapshot={snapshot} send={dispatch} />}
          {page === "primary" && <PrimaryLoopPanel snapshot={snapshot} send={send} />}
          {page === "steam-generation" && (
            <SteamGenerationPanel snapshot={snapshot} send={send} openCard={openCard} showCard={showCard} />
          )}
          {page === "secondary" && <SecondaryLoopPanel snapshot={snapshot} send={send} />}
          {page === "primary-overview" && (
            <div className="plate overview">
              <PrimaryOverview snapshot={snapshot} />
            </div>
          )}
          {page === "secondary-overview" && (
            <div className="plate overview">
              <SecondaryOverview snapshot={snapshot} />
            </div>
          )}
          {page === "reactor" && (
            <ReactorPanel
              key={loads}
              snapshot={snapshot}
              send={send}
              openCard={openCard}
              showCard={showCard}
              plot={plot}
            />
          )}
        </main>
        {procedure.open && <ProcedurePanel procedure={procedure} />}
      </div>
      {logOpen && (
        <aside aria-label="Event log">
          <h2>Event log</h2>
          <ol>
            {snapshot.log.map((entry, index) => (
              <li key={index}>
                {formatPlantTime(entry.time)} {entry.text}
              </li>
            ))}
          </ol>
        </aside>
      )}
    </>
  )
}

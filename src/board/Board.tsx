/**
 * The operator board. It only reads snapshots and sends commands; it calculates no physics (ADR 0001).
 * The overview is the start page.
 */
import { useCallback, useState } from "react"
import type { Command, Snapshot } from "../engine/index.ts"
import { formatPlantTime } from "./format.ts"
import { Header } from "./Header.tsx"
import { Overview } from "./Overview.tsx"
import { ReactorPanel } from "./ReactorPanel.tsx"
import { PAGE_NAMES, usePage } from "./pages.ts"
import { PrimaryLoopPanel } from "./PrimaryLoopPanel.tsx"
import { SessionEndPanel } from "./SessionEndPanel.tsx"
import { useOpenCard } from "./useOpenCard.ts"
import {
  CondenserPage,
  FeedwaterB,
  FeedwaterD,
  PrototypeBar,
  SecondaryPage,
  useVariant,
} from "./prototype/FeedwaterPrototype.tsx"
import { PrimaryOverview, SecondaryOverview } from "./prototype/SplitOverviews.tsx"
import "./board.css"

export function Board({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  const page = usePage()
  const [variant, setVariant] = useVariant()
  const [logOpen, setLogOpen] = useState(false)
  // Counts preset loads, so the reactor panel starts afresh and forgets a half-made selection
  const [loads, setLoads] = useState(0)
  const [openCard, showCard] = useOpenCard(page)
  const dispatch = useCallback(
    (command: Command) => {
      if (command.type === "loadPreset") setLoads((count) => count + 1)
      send(command)
    },
    [send],
  )
  return (
    <>
      <Header
        snapshot={snapshot}
        send={dispatch}
        page={page}
        logOpen={logOpen}
        toggleLog={() => setLogOpen(!logOpen)}
      />
      <main>
        {snapshot.end && <SessionEndPanel end={snapshot.end} snapshot={snapshot} send={dispatch} />}
        {page === "primary" && (
          <PrimaryLoopPanel snapshot={snapshot} send={send} openCard={openCard} showCard={showCard} />
        )}
        {page === "secondary" && (
          <SecondaryPage variant={variant} s={snapshot} send={send} openCard={openCard} showCard={showCard} />
        )}
        {page === "condenser" && (
          <CondenserPage variant={variant} s={snapshot} send={send} openCard={openCard} showCard={showCard} />
        )}
        {page === "feedwater" &&
          (variant === "D" ? <FeedwaterD s={snapshot} /> : <FeedwaterB s={snapshot} />)}
        {(page === "overview-primary" || page === "overview-secondary") && (
          <div className="plate overview">
            {page === "overview-primary" ? (
              <PrimaryOverview snapshot={snapshot} />
            ) : (
              <SecondaryOverview snapshot={snapshot} />
            )}
          </div>
        )}
        {page === "overview" && (
          <div className="plate overview">
            <h1>{PAGE_NAMES[page]}</h1>
            <Overview snapshot={snapshot} />
          </div>
        )}
        {page === "reactor" && (
          <ReactorPanel key={loads} snapshot={snapshot} send={send} openCard={openCard} showCard={showCard} />
        )}
      </main>
      {import.meta.env.DEV && (
        <PrototypeBar s={snapshot} send={dispatch} page={page} variant={variant} setVariant={setVariant} />
      )}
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

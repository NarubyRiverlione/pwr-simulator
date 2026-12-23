/**
 * The operator board. It only reads snapshots and sends commands; it calculates no physics (ADR 0001).
 * The overview is the start page.
 */
import { useState } from "react"
import type { Command, Snapshot } from "../engine/index.ts"
import { formatPlantTime } from "./format.ts"
import { Header } from "./Header.tsx"
import { Overview } from "./Overview.tsx"
import { ReactorPanel } from "./ReactorPanel.tsx"
import { PAGE_NAMES, usePage } from "./pages.ts"
import { PrimaryLoopPanel } from "./PrimaryLoopPanel.tsx"
import "./board.css"

export function Board({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  const page = usePage()
  const [logOpen, setLogOpen] = useState(false)
  return (
    <>
      <Header
        snapshot={snapshot}
        send={send}
        page={page}
        logOpen={logOpen}
        toggleLog={() => setLogOpen(!logOpen)}
      />
      <main>
        <h1>{PAGE_NAMES[page]}</h1>
        {page === "primary" && <PrimaryLoopPanel snapshot={snapshot} send={send} />}
        {page === "overview" && (
          <div className="plate">
            <Overview snapshot={snapshot} />
          </div>
        )}
        {page === "reactor" && <ReactorPanel snapshot={snapshot} send={send} />}
      </main>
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

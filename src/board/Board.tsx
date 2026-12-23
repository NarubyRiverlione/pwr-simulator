/**
 * The operator board. It only reads snapshots and sends commands; it calculates no physics (ADR 0001).
 * Panels without their own component are shells until later tickets add them.
 */
import { useState } from "react"
import type { Command, Snapshot } from "../engine/index.ts"
import { formatPlantTime } from "./format.ts"
import { Header } from "./Header.tsx"
import { ReactorPanel } from "./ReactorPanel.tsx"
import { PAGE_NAMES, PAGES, usePage } from "./pages.ts"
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
          <>
            <ul>
              {PAGES.filter((other) => other !== "overview").map((other) => (
                <li key={other}>
                  <a href={`#${other}`}>{PAGE_NAMES[other]}</a>
                </li>
              ))}
            </ul>
            <p>Coolant average: {snapshot.coolantAverage.toFixed(0)} °C</p>
            <p>Primary pressure: {snapshot.pressure.toFixed(0)} bar</p>
            <p>Steam pressure: {snapshot.steamPressure.toFixed(1)} bar</p>
            <p>Steam flow: {snapshot.steamFlow.toFixed(0)} kg/s</p>
          </>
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

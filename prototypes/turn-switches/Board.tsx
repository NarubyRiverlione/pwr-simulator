/**
 * PROTOTYPE: a copy of the operator board of 2 January 2027, with the page "Steam generation" in turn switches.
 */
import { useCallback, useState } from "react"
import type { Command, Snapshot } from "../../src/engine/index.ts"
import { formatPlantTime } from "../../src/board/format.ts"
import { GeneratorPanel } from "../../src/board/GeneratorPanel.tsx"
import { Header } from "../../src/board/Header.tsx"
import { ReactorPanel } from "../../src/board/ReactorPanel.tsx"
import { shortcutOf, usePage } from "../../src/board/pages.ts"
import type { Page } from "../../src/board/pages.ts"
import { PrimaryLoopPanel } from "../../src/board/PrimaryLoopPanel.tsx"
import { PrimaryOverview } from "../../src/board/PrimaryOverview.tsx"
import { ProcedurePanel } from "../../src/board/ProcedurePanel.tsx"
import { SecondaryLoopPanel } from "../../src/board/SecondaryLoopPanel.tsx"
import { SecondaryOverview } from "../../src/board/SecondaryOverview.tsx"
import { SteamGenerationPanel } from "../../src/board/SteamGenerationPanel.tsx"
import { TurbinePanel } from "../../src/board/TurbinePanel.tsx"
import { SessionEndPanel } from "../../src/board/SessionEndPanel.tsx"
import type { CardState } from "../../src/board/ReferenceCard.tsx"
import { useOpenCard } from "../../src/board/useOpenCard.ts"
import { flagOf, PrototypeBar, SteamGenerationSwitches, useVariant } from "./TurnSwitchPrototype.tsx"
import type { Flags } from "./TurnSwitchPrototype.tsx"
import { usePlot } from "../../src/board/usePlot.ts"
import type { PlotState } from "../../src/board/usePlot.ts"
import { useProcedure } from "../../src/board/useProcedure.ts"
import "../../src/board/board.css"

type Send = (command: Command) => void

function EventLog({ log }: { log: Snapshot["log"] }) {
  return (
    <aside aria-label="Event log">
      <h2>Event log</h2>
      <ol>
        {log.map((entry, index) => (
          <li key={index}>
            {formatPlantTime(entry.time)} {entry.text}
          </li>
        ))}
      </ol>
    </aside>
  )
}

// The overview diagram of the page, nothing on the other pages
function Overview({ page, snapshot }: { page: Page; snapshot: Snapshot }) {
  return (
    <>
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
    </>
  )
}

type PageProps = CardState & {
  page: Page
  snapshot: Snapshot
  send: Send
  plot: PlotState
  // Preset loads so far
  loads: number
  // Prototype: the flags of the pistol grips, and whether the switches are shown
  flags: Flags
  switches: boolean
}

function PagePanel({ page, snapshot, send, openCard, showCard, plot, loads, flags, switches }: PageProps) {
  return (
    <>
      {page === "primary" && <PrimaryLoopPanel snapshot={snapshot} send={send} />}
      {page === "steam-generation" && switches && (
        <SteamGenerationSwitches
          snapshot={snapshot}
          send={send}
          flags={flags}
          openCard={openCard}
          showCard={showCard}
        />
      )}
      {page === "steam-generation" && !switches && (
        <SteamGenerationPanel snapshot={snapshot} send={send} openCard={openCard} showCard={showCard} />
      )}
      {page === "secondary" && <SecondaryLoopPanel snapshot={snapshot} send={send} />}
      {page === "turbine" && <TurbinePanel snapshot={snapshot} send={send} />}
      {page === "generator" && <GeneratorPanel snapshot={snapshot} send={send} />}
      <Overview page={page} snapshot={snapshot} />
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
    </>
  )
}

type BoardProps = { snapshot: Snapshot; send: Send; onBackToMain?: () => void }

export function Board({ snapshot, send, onBackToMain }: BoardProps) {
  const page = usePage()
  const [logOpen, setLogOpen] = useState(false)
  // Counts preset loads, so the reactor panel starts afresh and forgets a half-made selection
  const [loads, setLoads] = useState(0)
  const [openCard, showCard] = useOpenCard(page)
  const [variant, swap] = useVariant()
  const [flags, setFlags] = useState<Flags>({})
  const [refusing, setRefusing] = useState(false)
  // The handles start as the preset has the equipment, so that a trip later on shows as a mismatch
  if (flags.isolation === undefined) {
    setFlags({
      isolation: snapshot.isolationValves,
      ...Object.fromEntries(snapshot.feedPumps.map((running, pump) => [`feed-${pump}`, running])),
    })
  }
  const sendByHand = useCallback(
    (command: Command) => {
      setFlags((before) => ({ ...before, ...flagOf(command) }))
      if (refusing && command.type === "switchFeedPump" && command.pump === 0 && command.on) return
      send(command)
    },
    [send, refusing],
  )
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
        setFlags({})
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
        onBackToMain={onBackToMain}
      />
      <main>
        <kbd className="page-key" title="Keyboard shortcut of this page">
          {shortcutOf(page)}
        </kbd>
        {snapshot.end && <SessionEndPanel end={snapshot.end} snapshot={snapshot} send={dispatch} />}
        <PagePanel
          page={page}
          snapshot={snapshot}
          send={sendByHand}
          flags={flags}
          switches={variant === "switches"}
          openCard={openCard}
          showCard={showCard}
          plot={plot}
          loads={loads}
        />
      </main>
      <PrototypeBar
        variant={variant}
        swap={swap}
        trip={() => send({ type: "switchFeedPump", pump: 0, on: false })}
        refusing={refusing}
        refuse={() => setRefusing(!refusing)}
      />
      {procedure.open && <ProcedurePanel procedure={procedure} />}
      {logOpen && <EventLog log={snapshot.log} />}
    </>
  )
}

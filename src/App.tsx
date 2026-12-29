/**
 * The app: the landing page, where a session is started, and the board of that session. It opens on the landing page,
 * from which the plant guide is read.
 * From "New session…" the board stays behind it as it was, hidden and doing nothing, until "Back" or a new "Start".
 */
import { Activity, useState } from "react"
import { Board } from "./board/Board.tsx"
import { LandingPage } from "./board/LandingPage.tsx"
import { PlantGuide } from "./board/PlantGuide.tsx"
import { DEFAULT_CHOICE, startCommand } from "./drawStart.ts"
import type { Draw } from "./drawStart.ts"
import { useSimulation } from "./useSimulation.ts"

export default function App({ draw }: { draw?: Draw }) {
  const [choice, setChoice] = useState(DEFAULT_CHOICE)
  // Sessions started so far; each gets a board of its own
  const [sessions, setSessions] = useState(0)
  const [landing, setLanding] = useState(true)
  // The plant guide over the landing page
  const [guide, setGuide] = useState(false)
  const { snapshot, send } = useSimulation(!landing, draw)

  const start = () => {
    send(startCommand(choice))
    setSessions(sessions + 1)
    setLanding(false)
  }

  return (
    <>
      {guide && <PlantGuide onBack={() => setGuide(false)} />}
      {landing && !guide && (
        <LandingPage
          choice={choice}
          onChoice={setChoice}
          onStart={start}
          onGuide={() => setGuide(true)}
          {...(sessions > 0 && { onBack: () => setLanding(false) })}
        />
      )}
      {sessions > 0 && (
        <Activity mode={landing ? "hidden" : "visible"}>
          <Board key={sessions} snapshot={snapshot} send={send} onNewSession={() => setLanding(true)} />
        </Activity>
      )}
    </>
  )
}

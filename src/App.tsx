/**
 * The app: the landing page, where a session is started, and the board of that session. It opens on the landing page,
 * from which the plant guide is read, at its top or at a component of the plant diagram, and the privacy notice.
 * From "Back to main" in the header the board stays behind it as it was, hidden and doing nothing, until "Back" or a new "Start".
 */
import { Activity, useState } from "react"
import type { ComponentProps } from "react"
import { Board } from "./board/Board.tsx"
import { LandingPage } from "./board/LandingPage.tsx"
import { PlantGuide } from "./board/PlantGuide.tsx"
import { PrivacyPage } from "./board/PrivacyPage.tsx"
import { DEFAULT_CHOICE, startCommand } from "./drawStart.ts"
import type { Draw } from "./drawStart.ts"
import { useSimulation } from "./useSimulation.ts"

// The landing page, or the plant guide or the privacy notice read from it
function Landing(props: Omit<ComponentProps<typeof LandingPage>, "onGuide" | "onPrivacy">) {
  const [guide, setGuide] = useState<{ at?: string | undefined }>()
  const [privacy, setPrivacy] = useState(false)
  if (guide) return <PlantGuide at={guide.at} onBack={() => setGuide(undefined)} />
  if (privacy) return <PrivacyPage onBack={() => setPrivacy(false)} />
  return <LandingPage {...props} onGuide={(at) => setGuide({ at })} onPrivacy={() => setPrivacy(true)} />
}

export default function App({ draw }: { draw?: Draw }) {
  const [choice, setChoice] = useState(DEFAULT_CHOICE)
  // Sessions started so far; each gets a board of its own
  const [sessions, setSessions] = useState(0)
  const [landing, setLanding] = useState(true)
  const { snapshot, send } = useSimulation(!landing, draw)

  const start = () => {
    send(startCommand(choice))
    setSessions(sessions + 1)
    setLanding(false)
  }

  return (
    <>
      {landing && (
        <Landing
          choice={choice}
          onChoice={setChoice}
          onStart={start}
          {...(sessions > 0 && { onBack: () => setLanding(false) })}
        />
      )}
      {sessions > 0 && (
        <Activity mode={landing ? "hidden" : "visible"}>
          <Board key={sessions} snapshot={snapshot} send={send} onBackToMain={() => setLanding(true)} />
        </Activity>
      )}
    </>
  )
}

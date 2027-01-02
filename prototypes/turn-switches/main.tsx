/**
 * PROTOTYPE. Starts the board with turn switches at 100 % power, without the landing page.
 */
import { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { useSimulation } from "../../src/useSimulation.ts"
import { Board } from "./Board.tsx"

if (window.location.hash === "") window.location.hash = "steam-generation"

function Prototype() {
  const { snapshot, send } = useSimulation(true)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    send({ type: "loadPreset", preset: "power-100" })
    setReady(true)
  }, [send])
  return ready ? <Board snapshot={snapshot} send={send} /> : null
}

const root = document.getElementById("root")
if (root) createRoot(root).render(<Prototype />)

/**
 * Runs the engine in the browser and gives the board snapshots and a way to send commands (ADR 0001, 0008).
 * Plant time stands still while the tab is hidden. The same shape would fit an engine in a worker or on a server.
 */
import { useCallback, useEffect, useState } from "react"
import { createClock, createEngine } from "./engine/index.ts"
import type { Command, Snapshot } from "./engine/index.ts"

// About ten snapshots a second
const SNAPSHOT_MILLISECONDS = 100

// A sleeping computer or a stalled page must not be caught up in one go
const MAX_ELAPSED_MILLISECONDS = 1000

export function useSimulation(): { snapshot: Snapshot; send: (command: Command) => void } {
  const [engine] = useState(() => createEngine())
  const [snapshot, setSnapshot] = useState(engine.snapshot)

  useEffect(() => {
    const clock = createClock(engine)
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      const elapsed = Math.min(now - last, MAX_ELAPSED_MILLISECONDS)
      last = now
      if (document.hidden) return
      clock.advance(elapsed / 1000)
      setSnapshot(engine.snapshot())
    }
    // Time spent hidden is dropped, also when the browser ran no timer meanwhile
    const restart = () => {
      last = performance.now()
    }
    const timer = setInterval(tick, SNAPSHOT_MILLISECONDS)
    document.addEventListener("visibilitychange", restart)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", restart)
    }
  }, [engine])

  const send = useCallback(
    (command: Command) => {
      engine.send(command)
      setSnapshot(engine.snapshot())
    },
    [engine],
  )

  return { snapshot, send }
}

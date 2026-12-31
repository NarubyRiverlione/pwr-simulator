/**
 * Runs the engine in the browser and gives the board snapshots and a way to send commands (ADR 0001, 0008).
 * Plant time stands still while the tab is hidden and while the session is not running, before the first start and
 * under the landing page. The same shape would fit an engine in a worker or on a server.
 * A preset that is loaded without a past of its own gets one drawn, and one without a speed offset gets that too.
 */
import { useCallback, useEffect, useState } from "react"
import { createDraw } from "./drawStart.ts"
import type { Draw } from "./drawStart.ts"
import { createClock, createEngine } from "./engine/index.ts"
import type { Command, Snapshot } from "./engine/index.ts"

// About ten snapshots a second
const SNAPSHOT_MILLISECONDS = 100

// A sleeping computer or a stalled page must not be caught up in one go
const MAX_ELAPSED_MILLISECONDS = 1000

// What a command carries it keeps, as "Restart this preset" does; a past of its own takes none of the drawn one
function withStart(command: Command, draw: Draw): Command {
  if (command.type !== "loadPreset") return command
  const drawn = draw(command.preset)
  const { history, iodineXenon, ...besides } = drawn
  return { ...(command.history || command.iodineXenon ? besides : drawn), ...command }
}

export function useSimulation(
  running: boolean,
  given?: Draw,
): { snapshot: Snapshot; send: (command: Command) => void } {
  const [draw] = useState(() => given ?? createDraw(window.location.search))
  const [engine] = useState(createEngine)
  const [clock] = useState(() => createClock(engine))
  const [snapshot, setSnapshot] = useState(engine.snapshot)

  useEffect(() => {
    if (!running) return
    // From now: the time spent not running is dropped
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
  }, [engine, clock, running])

  const send = useCallback(
    (command: Command) => {
      engine.send(withStart(command, draw))
      setSnapshot(engine.snapshot())
    },
    [engine, draw],
  )

  return { snapshot, send }
}

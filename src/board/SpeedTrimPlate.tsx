/**
 * The speed trim, LOWER and RAISE, and the state of the synchronising with its refusals (ADR 0022).
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { Reading } from "./Reading.tsx"

type Props = { snapshot: Snapshot; send: (command: Command) => void }

// The last refusal or cancel, otherwise what the breaker is doing
function synchronising({ synchronisingRefusal, closeWaiting, breakerClosed }: Snapshot): string {
  if (synchronisingRefusal !== null) return synchronisingRefusal
  if (closeWaiting) return "Armed: waiting for 12 o'clock"
  return breakerClosed ? "On the grid" : "Breaker open"
}

export function SpeedTrimPlate({ snapshot, send }: Props) {
  return (
    <section aria-label="Speed trim" className="plate speed-trim">
      <h2>Speed trim</h2>
      <div role="group" aria-label="Speed trim" className="controls">
        <button type="button" onClick={() => send({ type: "trimSpeed", by: -1 })}>
          LOWER
        </button>
        <button type="button" onClick={() => send({ type: "trimSpeed", by: 1 })}>
          RAISE
        </button>
      </div>
      <div className="readings">
        <Reading name="Synchronising" value={synchronising(snapshot)} />
      </div>
    </section>
  )
}

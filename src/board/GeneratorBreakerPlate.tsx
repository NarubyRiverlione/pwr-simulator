/**
 * The generator breaker with its lamp, CLOSE and OPEN, and the electrical output. CLOSE stands pressed while it waits for
 * 12 o'clock. A refusal shows on the status LCD and on the plate of the speed trim.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { formatFixed } from "./format.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

type Props = { snapshot: Snapshot; send: (command: Command) => void }

export function GeneratorBreakerPlate({ snapshot, send }: Props) {
  const { breakerClosed, closeWaiting, electricalOutput } = snapshot
  return (
    <section aria-label="Generator breaker" className="plate generator-breaker">
      <h2>Generator breaker</h2>
      <div role="group" aria-label="Breaker" className="controls">
        <Lamp name="Generator breaker lamp" lit={breakerClosed} state={["Closed", "Open"]} />
        <button type="button" aria-pressed={closeWaiting} onClick={() => send({ type: "closeBreaker" })}>
          CLOSE
        </button>
        <button type="button" onClick={() => send({ type: "openBreaker" })}>
          OPEN
        </button>
      </div>
      <div className="readings">
        <Reading name="Electrical output" value={`${formatFixed(electricalOutput, 0)} MWe`}>
          <Scale gauge="electricalOutput" value={electricalOutput} limits={[]} />
        </Reading>
      </div>
    </section>
  )
}

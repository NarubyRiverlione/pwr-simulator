/**
 * The operator board. It only reads snapshots (and later sends commands); it calculates no physics (ADR 0001).
 */
import type { Snapshot } from "../engine/index.ts"

export function Board({ snapshot }: { snapshot: Snapshot }) {
  return (
    <main>
      <h1>PWR Simulator</h1>
      <p>Plant time: {snapshot.plantTime.toFixed(1)} s</p>
    </main>
  )
}

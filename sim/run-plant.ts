/**
 * Shared helper for scenarios: run the engine for a plant time and return the snapshot.
 */
import { createEngine, STEP_SECONDS } from "../src/engine/index.ts"
import type { Snapshot } from "../src/engine/index.ts"

export function runFor(seconds: number): Snapshot {
  const engine = createEngine()
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) engine.step()
  return engine.snapshot()
}

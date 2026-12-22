/**
 * The engine: a plain function that advances one step of plant time, behind commands and snapshots (ADR 0001, 0008).
 * No React and no knowledge of the board; a lint rule enforces that. Physics follows in later issues.
 */

// One step of plant time in seconds (spec: 0.1 s)
export const STEP_SECONDS = 0.1

export type Snapshot = {
  // Plant time in seconds since the preset was loaded
  readonly plantTime: number
}

export type Engine = {
  step: () => void
  snapshot: () => Snapshot
}

export function createEngine(): Engine {
  let steps = 0
  return {
    step: () => {
      steps += 1
    },
    // Derived from the step count so repeated addition of 0.1 does not drift
    snapshot: () => ({ plantTime: steps * STEP_SECONDS }),
  }
}

/**
 * The clock around the engine: turns elapsed real time into whole steps at the playback speed (ADR 0008).
 * It never changes the step size, so a session gives the same result at every speed (ADR 0005). The speed can drop
 * on a step, on a scram or a new alarm, and the steps still owed then follow the new speed.
 */
import { STEP_SECONDS } from "./engine.ts"
import type { Engine } from "./engine.ts"

// Absorbs floating point error, so that exactly enough elapsed time gives the step
const TOLERANCE = 1e-6

export type Clock = {
  advance: (elapsedSeconds: number) => void
}

export function createClock(engine: Engine): Clock {
  // Steps owed but not yet taken, carried over to the next call
  let owed = 0
  return {
    advance: (elapsedSeconds) => {
      let speed = engine.speed()
      owed += (elapsedSeconds * speed) / STEP_SECONDS
      while (owed + TOLERANCE >= 1) {
        engine.step()
        owed -= 1
        const next = engine.speed()
        if (next !== speed) owed *= next / speed
        speed = next
      }
    },
  }
}

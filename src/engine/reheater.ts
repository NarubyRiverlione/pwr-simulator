/**
 * The reheater's one switch, "Reheater steam" (ADR 0023), and the part of its full heating it gives, 0 to 1. The part
 * moves towards the switch, up and down at the same rate. Without turbine steam there is nothing to heat and no steam to
 * heat it with, so the part is gone at once and, with the switch left on, rises again from nothing. The steam it takes
 * and what that does to the turbine are in turbine.ts.
 */
import { approach } from "./approach.ts"

// Seconds from nothing to the full share (A); a real one takes an hour
export const REHEATER_RISE_SECONDS = 600 // (A)

// Takes whether it starts switched on at its full share, as with a turbine on load
export function createReheater(full = false) {
  let on = full
  let share = full ? 1 : 0
  return {
    // Takes whether steam flows through the turbine, over dt seconds, and answers with the share now
    step: (dt: number, flowing: boolean): number => {
      share = flowing ? approach(share, on ? 1 : 0, dt / REHEATER_RISE_SECONDS) : 0
      return share
    },
    switch: (next: boolean) => {
      on = next
    },
    switchedOn: () => on,
  }
}

/**
 * What the controls of the bypass valve and the steam relief valve share: the modes and how fast the opening knob turns.
 */
import type { BypassMode } from "../engine/index.ts"

export const MODES: readonly (readonly [BypassMode, string])[] = [
  ["automatic", "Automatic"],
  ["manual", "Manual"],
]

// Change per second of the opening with the knob turned fully, in percent open (A)
export const OPENING_RATE = 16

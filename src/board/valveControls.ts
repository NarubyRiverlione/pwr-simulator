/**
 * What the controls of the bypass, steam relief and feedwater valves and the start-up feed pump share: the modes, and for the first two how fast the
 * opening knob turns.
 */
import type { BypassMode, BypassSignal } from "../engine/index.ts"

export const MODES: readonly (readonly [BypassMode, string])[] = [
  ["automatic", "Automatic"],
  ["manual", "Manual"],
]

export const SIGNALS: readonly (readonly [BypassSignal, string])[] = [
  ["pressure", "PRESSURE"],
  ["temperature", "TEMPERATURE"],
]

// Change per second of the opening with the knob turned fully, in percent open (A)
export const OPENING_RATE = 16

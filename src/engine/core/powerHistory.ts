/**
 * The power history (ADR 0018): a long run at one power, ended by a scram some hours ago. Iodine, xenon and decay heat
 * follow from it. Which history a session gets is chosen outside the engine, which has no randomness (ADR 0001).
 */
import { createDecayHeat } from "./decayHeat.ts"
import { afterScram, steadyIodineXenon } from "./xenon.ts"

export type PowerHistory = {
  // Percent of full power before the scram
  readonly power: number
  // Hours since the scram
  readonly hours: number
}

export const secondsSinceScram = ({ hours }: PowerHistory) => hours * 3600

export const decayHeatAfter = (history: PowerHistory) =>
  createDecayHeat(history.power / 100, secondsSinceScram(history))

// Iodine and xenon in pcm, and the decay heat in percent of full power
export function leftBy(history: PowerHistory) {
  return {
    ...afterScram(steadyIodineXenon(history.power / 100), secondsSinceScram(history)),
    decayHeat: decayHeatAfter(history).heat() * 100,
  }
}

/**
 * The core: neutron level, reactivity, reactor period and the source range count rate. It reads rod positions
 * and temperatures from the plant; the loop takes its power as heat into the fuel.
 */
import type { PlantState } from "../presets.ts"
import { advance, climb, critical, subcritical } from "./kinetics.ts"
import { reactivity } from "./reactivity.ts"
import type { Conditions } from "./reactivity.ts"

// Thermal power at full power, MW
export const FULL_POWER_MW = 3411

// Source range counts/s at full power (A)
const COUNTS_AT_FULL_POWER = 1e10

// A longer period than this in seconds reads as infinite: the reactor is steady (A)
const STEADY_PERIOD = 3600

const PCM = 1e-5

export type CoreSnapshot = {
  // Reactor power in percent of full power
  readonly power: number
  // Source range count rate in counts/s
  readonly countRate: number
  // In pcm
  readonly reactivity: number
  // Seconds for power to change by a factor of e, negative when falling; null is infinite
  readonly period: number | null
}

// A preset with a neutron level is critical; without one it rests on the source
export function createCore(initial: PlantState) {
  let pcm = reactivity(initial)
  const level = initial.power / 100
  let neutrons = level > 0 ? critical(level, pcm * PCM) : subcritical(pcm * PCM)
  // Seconds for the level to change by a factor of e
  let period = level > 0 ? level / climb(level, pcm * PCM) : Number.POSITIVE_INFINITY

  return {
    // MW the core produces
    heat: () => neutrons.level * FULL_POWER_MW,
    step: (conditions: Conditions, seconds: number) => {
      pcm = reactivity(conditions)
      const before = neutrons.level
      neutrons = advance(neutrons, pcm * PCM, seconds)
      period = seconds / Math.log(neutrons.level / before)
    },
    snapshot: (): CoreSnapshot => ({
      power: neutrons.level * 100,
      countRate: neutrons.level * COUNTS_AT_FULL_POWER,
      reactivity: pcm,
      period: Math.abs(period) <= STEADY_PERIOD ? period : null,
    }),
  }
}

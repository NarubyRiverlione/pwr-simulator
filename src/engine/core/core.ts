/**
 * The core: neutron level, reactivity, reactor period, source range count rate, decay heat, and iodine and xenon. It
 * reads rod positions and temperatures from the plant; the loop takes its heat, from fission and from decay, into the fuel.
 */
import type { PlantState } from "../presets.ts"
import { createDecayHeat, DECAY_SHARE, longRunLevel } from "./decayHeat.ts"
import { advance, climb, critical, subcritical } from "./kinetics.ts"
import { reactivity, rodWorth } from "./reactivity.ts"
import type { Conditions } from "./reactivity.ts"
import { decayHeatAfter } from "./powerHistory.ts"
import { createIodineXenon } from "./xenon.ts"

// Thermal power at full power, MW
export const FULL_POWER_MW = 3411

// Source range counts/s at full power (A)
const COUNTS_AT_FULL_POWER = 1e10

// The count rate the source range reads at this reactor power in percent
export const countRateAt = (power: number) => (power / 100) * COUNTS_AT_FULL_POWER

// A longer period than this in seconds reads as infinite: the reactor is steady (A)
const STEADY_PERIOD = 3600

const PCM = 1e-5

export type CoreSnapshot = {
  // Reactor power: the neutron level in percent of full power, which the protections also act on
  readonly power: number
  // Heat from decay in percent of full power, part of what the fuel receives
  readonly decayHeat: number
  // In pcm of the xenon they are or will become
  readonly iodine: number
  readonly xenon: number
  // Source range count rate in counts/s
  readonly countRate: number
  // In pcm
  readonly reactivity: number
  // Seconds for power to change by a factor of e, negative when falling; null is infinite
  readonly period: number | null
}

// The worth of the rods last asked about: they stand still in most steps. A set is known by its object, as the rod
// drive never changes one it has given out: rods that move come as a new set
function cachedRodWorth() {
  let last: { readonly rods: Conditions["rods"]; readonly worth: number } | undefined
  return (rods: Conditions["rods"]) => {
    if (last?.rods !== rods) last = { rods, worth: rodWorth(rods) }
    return last.worth
  }
}

// What the core reads of the plant; it keeps its xenon itself
type PlantConditions = Omit<Conditions, "xenon">

// A preset with a neutron level is critical; without one it rests on the source
export function createCore(initial: PlantState) {
  const worthOf = cachedRodWorth()
  let pcm = reactivity(initial)
  const level = initial.power / 100
  let neutrons = level > 0 ? critical(level, pcm * PCM) : subcritical(pcm * PCM)
  // Seconds for the level to change by a factor of e
  let period = level > 0 ? level / climb(level, pcm * PCM) : Number.POSITIVE_INFINITY
  // Decay heat some hours after a scram is shared over the groups unlike that of a long run
  const decay = initial.history
    ? decayHeatAfter(initial.history)
    : createDecayHeat(longRunLevel(initial.decayHeat / 100))
  const poison = createIodineXenon(initial)

  return {
    // MW the core produces: after a long run at a level, fission and decay together are that level of full power
    heat: () => {
      return (neutrons.level * (1 - DECAY_SHARE) + decay.heat()) * FULL_POWER_MW
    },
    step: (conditions: PlantConditions, seconds: number) => {
      pcm = reactivity({ ...conditions, xenon: poison.xenon() }, worthOf(conditions.rods))
      const before = neutrons.level
      neutrons = advance(neutrons, pcm * PCM, seconds)
      period = seconds / Math.log(neutrons.level / before)
      decay.step(neutrons.level, seconds)
      poison.step(neutrons.level, seconds)
    },
    snapshot: (): CoreSnapshot => ({
      power: neutrons.level * 100,
      decayHeat: decay.heat() * 100,
      iodine: poison.iodine(),
      xenon: poison.xenon(),
      countRate: neutrons.level * COUNTS_AT_FULL_POWER,
      reactivity: pcm,
      period: Math.abs(period) <= STEADY_PERIOD ? period : null,
    }),
  }
}

/**
 * Iodine and xenon (ADR 0018): both in pcm of the xenon they are or will become, following the fission power, which
 * the neutron level stands for, without decay heat. Levels are fractions of full power.
 * Equations and sources: docs/research/xenon.md, section 3.
 */
import type { PlantState } from "../presets.ts"

export type IodineXenon = Pick<PlantState, "iodine" | "xenon">

// pcm xenon holds down after a long run at full power
const FULL_POWER_WORTH = 2850
// Decay constants in 1/s, from half-lives in hours
const IODINE_DECAY = Math.LN2 / (6.57 * 3600)
const XENON_DECAY = Math.LN2 / (9.1 * 3600)
// The share of the xenon that comes from iodine; the rest comes straight from fission
const FROM_IODINE = 0.95
// How much faster xenon burns than it decays at full power
const BURN = 3.5 // (A)
// pcm/s of both together at full power
const PRODUCTION = FULL_POWER_WORTH * XENON_DECAY * (1 + BURN)

const xenonRemoval = (level: number) => XENON_DECAY * (1 + BURN * level)

// What a long run at a level leaves
export function steadyIodineXenon(level: number): IodineXenon {
  return {
    iodine: (FROM_IODINE * PRODUCTION * level) / IODINE_DECAY,
    xenon: (PRODUCTION * level) / xenonRemoval(level),
  }
}

// What is left this long after a scram: without fission the equations solve in one go, iodine turning into xenon
export function afterScram({ iodine, xenon }: IodineXenon, seconds: number): IodineXenon {
  const iodineLeft = Math.exp(-IODINE_DECAY * seconds)
  const xenonLeft = Math.exp(-XENON_DECAY * seconds)
  const fed = (IODINE_DECAY * iodine * (iodineLeft - xenonLeft)) / (XENON_DECAY - IODINE_DECAY)
  return { iodine: iodine * iodineLeft, xenon: xenon * xenonLeft + fed }
}

export function createIodineXenon(initial: IodineXenon) {
  let { iodine, xenon } = initial

  return {
    iodine: () => iodine,
    xenon: () => xenon,
    // Exact for a level that holds over the step; xenon takes the iodine of its start, which hardly moves in a step
    step: (level: number, seconds: number) => {
      const made = (1 - FROM_IODINE) * PRODUCTION * level + IODINE_DECAY * iodine
      const removal = xenonRemoval(level)
      const towardsXenon = made / removal
      xenon = towardsXenon + (xenon - towardsXenon) * Math.exp(-removal * seconds)
      const towardsIodine = (FROM_IODINE * PRODUCTION * level) / IODINE_DECAY
      iodine = towardsIodine + (iodine - towardsIodine) * Math.exp(-IODINE_DECAY * seconds)
    },
  }
}

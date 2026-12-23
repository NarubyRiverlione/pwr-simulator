/**
 * Point kinetics: six delayed neutron groups and a constant source, solved implicitly on the fixed step
 * (ADR 0005). The neutron level is a fraction of full power and reactivity is a plain fraction, not pcm.
 * Sources: docs/research/reference-plant.md.
 */

export const BETA = 0.0076

// Decay constant in 1/s and share of beta per delayed group
const GROUPS = [
  { decay: 0.0128, share: 0.034 },
  { decay: 0.0318, share: 0.2 },
  { decay: 0.119, share: 0.183 },
  { decay: 0.3181, share: 0.404 },
  { decay: 1.4027, share: 0.145 },
  { decay: 3.9286, share: 0.034 },
]

// Neutron generation time in s (A)
export const GENERATION_TIME = 2e-5

// Source strength in neutron level per second (A): gives 10 to 100 counts/s at shutdown
export const SOURCE = 6.4e-6

export type Neutrons = {
  readonly level: number
  // Delayed neutron precursors per group, in units of the neutron level
  readonly precursors: readonly number[]
}

// Precursors that go with a level changing steadily by so much a second
function steady(level: number, rate: number): Neutrons {
  const precursors = GROUPS.map(
    ({ decay, share }) => ((share * BETA) / (GENERATION_TIME * decay)) * (level - rate / decay),
  )
  return { level, precursors }
}

// The steady level of a subcritical core: the source multiplied
export function subcritical(reactivity: number): Neutrons {
  return steady((SOURCE * GENERATION_TIME) / -reactivity, 0)
}

// The rate in level per second at which a core at or very near critical climbs, mostly by the source
export function climb(level: number, reactivity: number): number {
  const delayed = GROUPS.reduce((sum, { decay, share }) => sum + (share * BETA) / decay, 0)
  return (SOURCE + (reactivity * level) / GENERATION_TIME) / (1 + delayed / GENERATION_TIME)
}

export const critical = (level: number, reactivity: number) => steady(level, climb(level, reactivity))

// One backward Euler step
export function advance(neutrons: Neutrons, reactivity: number, seconds: number): Neutrons {
  let fed = neutrons.level + seconds * SOURCE
  let held = reactivity
  for (const [i, { decay, share }] of GROUPS.entries()) {
    const kept = 1 / (1 + seconds * decay)
    fed += seconds * decay * (neutrons.precursors[i] as number) * kept
    held -= share * BETA * kept
  }
  const level = fed / (1 - (seconds / GENERATION_TIME) * held)
  const precursors = GROUPS.map(
    ({ decay, share }, i) =>
      ((neutrons.precursors[i] as number) + (seconds * share * BETA * level) / GENERATION_TIME) /
      (1 + seconds * decay),
  )
  return { level, precursors }
}

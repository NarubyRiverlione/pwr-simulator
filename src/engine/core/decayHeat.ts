/**
 * Decay heat: three groups that follow the power history. Each builds towards its share of the fission power and
 * dies away at its own rate, so a core that has not been at power has none. Levels are fractions of full power.
 * Fitted to 6.2 % at 1 s, 3.6 % at 1 min, 1.3 % at 1 h, 0.6 % at 8 h and 0.4 % at 1 day after a long run.
 */

// Share of full power after a long run, and decay constant in 1/s
const GROUPS = [
  { share: 0.032, decay: 0.029 }, // (A)
  { share: 0.02357, decay: 3.878e-4 }, // (A)
  { share: 0.00735, decay: 7.04e-6 }, // (A)
]

// The part of full power that comes from decay after a long run; the rest is fission
export const DECAY_SHARE = GROUPS.reduce((sum, { share }) => sum + share, 0)

// The level of a long run that leaves this much decay heat, both as fractions of full power
export const longRunLevel = (heat: number) => heat / DECAY_SHARE

// Starts as after a long run at a level, ended this long ago; 0 is a core that has not been at power
export function createDecayHeat(longRun = 0, secondsSince = 0) {
  let groups = GROUPS.map(({ share, decay }) => share * longRun * Math.exp(-decay * secondsSince))

  return {
    heat: () => groups.reduce((sum, group) => sum + group, 0),
    // Exact for a neutron level that holds over the step
    step: (level: number, seconds: number) => {
      groups = GROUPS.map(({ share, decay }, i) => {
        const at = share * level
        return at + ((groups[i] as number) - at) * Math.exp(-decay * seconds)
      })
    },
  }
}

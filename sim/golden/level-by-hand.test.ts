import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { LEFT_FOR, LEVEL_LEFT } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const LEVEL_WARNINGS = ["steam-generator-low", "steam-generator-high"]

describe("golden: the level held by hand at 10 % for an hour", () => {
  it("brings the level back to its program, without a warning on it", () => {
    const seen: Snapshot[] = []
    // The water and energy balances are checked by the runner at every second
    const { final, samples } = runScenario(SCENARIOS["level-by-hand"], undefined, (s) => seen.push(s))

    expect(final.plantTime).toBeCloseTo(3600, 6)
    expect(seen.flatMap((s) => s.alarms).filter(({ id }) => LEVEL_WARNINGS.includes(id))).toEqual([])
    expect(final.alarms).toEqual([])
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])

    // The level is well off each time the operator comes back, short of water first and then with too much
    const [short, over] = LEVEL_LEFT.map(({ from }) => seen[from + LEFT_FOR] as Snapshot)
    expect((short as Snapshot).steamGeneratorLevel).toBeLessThan((short as Snapshot).programmedLevel - 5)
    expect((over as Snapshot).steamGeneratorLevel).toBeGreaterThan((over as Snapshot).programmedLevel + 5)
    for (const sample of samples.slice(-5)) {
      expect(Math.abs(sample.steamGeneratorLevel - sample.programmedLevel)).toBeLessThan(0.5)
      expect(Math.abs(sample.feedwaterFlow - sample.steamFlow)).toBeLessThan(3)
    }

    const file = new URL("level-by-hand.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      power: { value: (s) => s.power, within: 0.1 },
      steamGeneratorLevel: { value: (s) => s.steamGeneratorLevel, within: 0.5 },
      programmedLevel: { value: (s) => s.programmedLevel, within: 0.2 },
      steamFlow: { value: (s) => s.steamFlow, within: 1 },
      feedwaterFlow: { value: (s) => s.feedwaterFlow, within: 3 },
      feedwaterValveOpening: { value: (s) => s.feedwaterValveOpening, within: 0.2 },
    })
    expect(differences).toEqual([])
  }, 30_000)
})

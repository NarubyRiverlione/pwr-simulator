import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { HANDED_OVER_POWER } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const LEVEL_WARNINGS = ["steam-generator-low", "steam-generator-high"]

describe("golden: from 1 % to 10 %, handed over from the start-up feed pump to the feed pumps", () => {
  it("ends on the feed pumps with the level on its program, without a warning or a scram", () => {
    const seen: Snapshot[] = []
    // The water and energy balances are checked by the runner at every second
    const { final, samples } = runScenario(SCENARIOS["feed-hand-over"], undefined, (s) => seen.push(s))
    const start = seen[0] as Snapshot

    expect(start.startUpFeedPump).toBe(true)
    expect(start.feedPumps).not.toContain(true)
    expect(start.feedwaterValveOpening).toBe(0)
    expect(start.power).toBeCloseTo(1, 1)

    expect(final.startUpFeedPump).toBe(false)
    expect(final.feedPumps).toContain(true)
    expect(final.feedwaterValveOpening).toBeGreaterThan(0)
    expect(final.feedwaterFlow).toBe(final.feedPumpFlow)

    expect(final.scram).toBeNull()
    expect(seen.flatMap((s) => s.alarms).filter(({ id }) => LEVEL_WARNINGS.includes(id))).toEqual([])
    expect(final.alarms).toEqual([])
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])
    // About 10 %, and steady there for the last five minutes
    for (const sample of samples.slice(-5)) {
      expect(Math.abs(sample.power - HANDED_OVER_POWER)).toBeLessThan(0.5)
      expect(Math.abs(sample.steamGeneratorLevel - sample.programmedLevel)).toBeLessThan(0.5)
      expect(Math.abs(sample.feedwaterFlow - sample.steamFlow)).toBeLessThan(3)
    }

    const file = new URL("feed-hand-over.json", import.meta.url)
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

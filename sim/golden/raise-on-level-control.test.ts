import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { RAISED_POWER } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"
import { expectRaisedPower } from "./bands.ts"

const LEVEL_WARNINGS = ["steam-generator-low", "steam-generator-high"]

describe("golden: from 1 % to about 30 % with level control", () => {
  it("holds the level with one feed pump started and nothing else of the feedwater touched", () => {
    const seen: Snapshot[] = []
    // The water and energy balances are checked by the runner at every second
    const { final, samples } = runScenario(SCENARIOS["raise-on-level-control"], undefined, (s) =>
      seen.push(s),
    )

    expect(seen[0]?.power).toBeCloseTo(1, 1)
    for (const sample of samples.slice(-10)) expectRaisedPower(sample)
    expect(final.scram).toBeNull()
    expect(seen.flatMap((s) => s.alarms).filter(({ id }) => LEVEL_WARNINGS.includes(id))).toEqual([])
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])

    expect(final.log.filter(({ text }) => /feed/i.test(text)).map(({ text }) => text)).toEqual([
      "Started feed pump 1",
    ])
    expect(final).toMatchObject({
      feedwaterValveMode: "automatic",
      startUpFeedMode: "automatic",
      startUpFeedSwitch: "on",
      startUpFeedFlow: 0,
    })
    for (const s of seen) expect(Math.abs(s.steamGeneratorLevel - s.programmedLevel)).toBeLessThan(1)
    expect(Math.abs(final.power - RAISED_POWER)).toBeLessThan(1)

    const file = new URL("raise-on-level-control.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      power: { value: (s) => s.power, within: 0.01, relative: true },
      steamGeneratorLevel: { value: (s) => s.steamGeneratorLevel, within: 0.5 },
      programmedLevel: { value: (s) => s.programmedLevel, within: 0.2 },
      steamFlow: { value: (s) => s.steamFlow, within: 3 },
      feedwaterFlow: { value: (s) => s.feedwaterFlow, within: 5 },
      feedwaterValveOpening: { value: (s) => s.feedwaterValveOpening, within: 0.3 },
    })
    expect(differences).toEqual([])
  }, 120_000)
})

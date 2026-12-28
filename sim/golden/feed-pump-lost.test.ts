import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { FEED_PUMP_LOST_AT as LOST, SCENARIOS } from "../scenarios.ts"
import { expectRaisedPower } from "./bands.ts"

describe("golden: the only feed pump lost at about 30 %", () => {
  it("scrams on low level, lets the start-up feed pump take over and brings the level back", () => {
    const seen: Snapshot[] = []
    // The water and energy balances are checked by the runner at every second
    const { final, samples } = runScenario(SCENARIOS["feed-pump-lost"], undefined, (s, second) => {
      seen[second] = s
    })
    const before = seen[LOST] as Snapshot

    expectRaisedPower(before)
    expect(before.feedPumps).toEqual([true, false])
    expect(before).toMatchObject({ startUpFeedSwitch: "standby", startUpFeedPump: false, scram: null })
    expect(Math.abs(before.steamGeneratorLevel - before.programmedLevel)).toBeLessThan(1)

    // Measured: the scram 102 s after the loss
    const scrammed = seen.find((s) => s.scram !== null) as Snapshot
    expect(scrammed.scram).toBe("steam generator level low")
    expect(scrammed.plantTime).toBeGreaterThan(LOST + 60)
    expect(scrammed.plantTime).toBeLessThan(LOST + 180)
    const started = seen.find((s) => s.startUpFeedPump) as Snapshot
    expect(started.plantTime).toBeGreaterThan(LOST)
    expect(started.plantTime).toBeLessThanOrEqual(scrammed.plantTime)

    expect(final).toMatchObject({
      feedPumps: [false, false],
      startUpFeedPump: true,
      startUpFeedMode: "automatic",
      scram: "steam generator level low",
      end: null,
    })
    for (const sample of samples.slice(-10))
      expect(Math.abs(sample.steamGeneratorLevel - sample.programmedLevel)).toBeLessThan(1)
    const log = final.log.map(({ text }) => text)
    expect(log).toContain("Start-up feed pump started from standby")
    expect(log).toContain("Alarm: Steam generator level low")

    const file = new URL("feed-pump-lost.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      power: { value: (s) => s.power, within: 0.01, relative: true },
      steamGeneratorLevel: { value: (s) => s.steamGeneratorLevel, within: 0.5 },
      steamFlow: { value: (s) => s.steamFlow, within: 3 },
      feedwaterFlow: { value: (s) => s.feedwaterFlow, within: 3 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
    })
    expect(differences).toEqual([])
  }, 120_000)
})

import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { FEED_STOPPED_AT } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the feed pumps stopped at 10 % power with the start-up feed pump off", () => {
  it("lets the level fall, warns, scrams, and ends with the steam generators dry", () => {
    let before: Snapshot | undefined
    let warned: Snapshot | undefined
    let scrammed: Snapshot | undefined
    // The water and energy balances are checked by the runner at every second
    const { final } = runScenario(SCENARIOS["feed-pumps-stopped"], undefined, (s) => {
      if (s.plantTime === FEED_STOPPED_AT) before = s
      if (s.alarms.some(({ id }) => id === "steam-generator-low")) warned ??= s
      if (s.scram !== null) scrammed ??= s
      if (s.plantTime > FEED_STOPPED_AT) {
        expect(s.startUpFeedSwitch).toBe("off")
        expect(s.feedwaterFlow).toBe(0)
      }
    })

    const full = before as Snapshot
    const low = warned as Snapshot
    expect(low.plantTime).toBeGreaterThan(FEED_STOPPED_AT)
    expect(low.steamGeneratorLevel).toBeLessThan(25)
    expect(low.steamGeneratorLevel).toBeLessThan(full.steamGeneratorLevel)
    const tripped = scrammed as Snapshot
    expect(tripped.scram).toBe("steam generator level low")
    expect(tripped.plantTime).toBeGreaterThan(low.plantTime)
    expect(tripped.steamGeneratorLevel).toBeLessThan(11.5)
    expect(final.end).toMatchObject({ limit: "dry" })
    expect(final.end?.time).toBeGreaterThan(tripped.plantTime)
    expect(final.log.map(({ text }) => text)).toContain("Alarm: Steam generator level low")
  }, 120_000)
})

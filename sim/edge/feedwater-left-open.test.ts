import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { LEFT_OPEN_AT } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the feedwater valve left open by hand at 10 % power", () => {
  it("fills the steam generators, warns on the way, and then trips the feed pumps", () => {
    let warned: Snapshot | undefined
    let tripped: Snapshot | undefined
    // The water and energy balances are checked by the runner at every second
    const { final } = runScenario(SCENARIOS["feedwater-left-open"], undefined, (s) => {
      if (s.alarms.some(({ id }) => id === "steam-generator-high")) warned ??= s
      if (s.feedPumpsTripped !== null) tripped ??= s
    })

    const high = warned as Snapshot
    const trip = tripped as Snapshot
    expect(high.plantTime).toBeGreaterThan(LEFT_OPEN_AT)
    expect(high.feedPumps).toContain(true)
    expect(trip.plantTime).toBeGreaterThan(high.plantTime)
    expect(trip.steamGeneratorLevel).toBeGreaterThan(69)
    expect(trip.feedPumps).toEqual([false, false])
    expect(trip.feedwaterValveOpening).toBe(0)
    expect(final.feedwaterFlow).toBe(0)
    expect(final.steamGeneratorLevel).toBeLessThan(trip.steamGeneratorLevel)
    expect(final.log.map(({ text }) => text)).toContain(
      "Alarm: Feed pumps tripped: steam generator level high",
    )
  }, 30_000)
})

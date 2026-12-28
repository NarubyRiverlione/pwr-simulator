import { describe, expect, it } from "vitest"
import { START_UP_FEED_MOST } from "../../src/engine/index.ts"
import type { Snapshot } from "../../src/engine/index.ts"
import { CONDENSATE_STOPPED_AT } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the condensate pumps stopped at 10 % power", () => {
  it("draws the deaerator down, trips the feed pumps and starts the start-up feed pump, which gives too little", () => {
    let warned: Snapshot | undefined
    let tripped: Snapshot | undefined
    // The water and energy balances are checked by the runner at every second
    const { final } = runScenario(SCENARIOS["condensate-pumps-stopped"], undefined, (s) => {
      if (s.alarms.some(({ id }) => id === "deaerator-low")) warned ??= s
      if (s.feedPumpsTripped !== null) tripped ??= s
      if (tripped !== undefined) expect(s.feedwaterFlow).toBeLessThanOrEqual(tripped.feedwaterFlow)
    })

    const low = warned as Snapshot
    const trip = tripped as Snapshot
    expect(low.plantTime).toBeGreaterThan(CONDENSATE_STOPPED_AT)
    expect(low.deaeratorLevel).toBeLessThan(30)
    expect(low.deaeratorLevel).toBeGreaterThan(29)
    // The feedwater goes on from the deaerator
    expect(low.feedwaterFlow).toBeGreaterThan(100)
    expect(trip.plantTime).toBeGreaterThan(low.plantTime + 300)
    expect(trip.deaeratorLevel).toBeLessThan(10)
    expect(trip.deaeratorLevel).toBeGreaterThan(9)
    expect(trip.feedPumps).toEqual([false, false])
    expect(trip.startUpFeedPump).toBe(true)
    expect(trip.startUpFeedMode).toBe("automatic")
    // Its most is far short of the steam of 10 % power
    expect(final.feedPumpFlow).toBe(0)
    expect(final.startUpFeedFlow).toBeLessThanOrEqual(START_UP_FEED_MOST)
    expect(final.deaeratorFlow).toBe(0)
    expect(final.deaeratorLevel).toBeGreaterThan(9)
    expect(final.scram).toBe("steam generator level low")
    expect(final.steamWater.held).toBeLessThan(trip.steamWater.held - 20_000)
    const log = final.log.map(({ text }) => text)
    expect(log).toContain("Alarm: Deaerator level low")
    expect(log).toContain("Start-up feed pump started from standby")
    expect(log).toContain("Alarm: Feed pumps tripped: deaerator level low")
  }, 30_000)
})

import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { CONDENSATE_STOPPED_AT } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the condensate pumps stopped at 10 % power", () => {
  it("empties the deaerator, warns on the way, and then stops the feedwater", () => {
    let warned: Snapshot | undefined
    let empty: Snapshot | undefined
    let stopped: Snapshot | undefined
    // The water and energy balances are checked by the runner at every second
    const { final } = runScenario(SCENARIOS["condensate-pumps-stopped"], undefined, (s) => {
      if (s.alarms.some(({ id }) => id === "deaerator-low")) warned ??= s
      if (s.deaeratorLevel === 0) empty ??= s
      if (s.plantTime > CONDENSATE_STOPPED_AT && s.feedwaterFlow === 0) stopped ??= s
    })

    const low = warned as Snapshot
    const out = empty as Snapshot
    expect(low.deaeratorLevel).toBeLessThan(30)
    expect(low.deaeratorLevel).toBeGreaterThan(29)
    // The feedwater goes on from the deaerator
    expect(low.feedwaterFlow).toBeGreaterThan(100)
    expect(out.plantTime).toBeGreaterThan(low.plantTime + 600)
    expect((stopped as Snapshot).plantTime).toBeGreaterThanOrEqual(out.plantTime)
    expect(final.feedwaterFlow).toBe(0)
    expect(final.deaeratorFlow).toBe(0)
    expect(final.steamFlow).toBeGreaterThan(100)
    expect(final.steamWater.held).toBeLessThan(out.steamWater.held - 20_000)
    expect(final.log.map(({ text }) => text)).toContain("Alarm: Deaerator level low")
  }, 30_000)
})

import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const BLOCKED = "WITHDRAWAL BLOCKED: PERIOD SHORT"

describe("edge: continuous rod withdrawal", () => {
  it("is blocked on a short period, then scrammed, and can be reset once the rods are in", () => {
    const seen: { blocked?: Snapshot; tripped?: Snapshot } = {}
    const scenario = SCENARIOS["continuous-withdrawal"]
    const { final } = runScenario({
      ...scenario,
      operate: (snapshot, send) => {
        if (snapshot.plantTime === 0) seen.blocked = seen.tripped = undefined
        if (snapshot.scram !== null) seen.tripped ??= snapshot
        else if (seen.tripped === undefined && snapshot.status.includes(BLOCKED)) seen.blocked ??= snapshot
        scenario.operate?.(snapshot, send)
      },
    })
    expect(seen.blocked?.scram).toBeNull()
    expect(seen.blocked?.alarms).toEqual([{ id: "short-period", state: "new" }])
    expect(seen.tripped?.scram).toBe("source range high")
    expect(seen.tripped?.plantTime).toBeGreaterThan(seen.blocked?.plantTime as number)
    expect(final.scram).toBeNull()
    expect(Object.values(final.rods).flat()).toEqual(Array(15).fill(0))
    const events = final.log.map((entry) => entry.text)
    expect(events).toContain("Alarm: Short period, withdrawal blocked")
    expect(events.indexOf("SCRAM: source range high")).toBeGreaterThan(-1)
    // Nobody blocks the source range here, so its warning comes first
    expect(events).toContain("Alarm: Startup scram near")
    expect(events.indexOf("Alarm: Startup scram near")).toBeLessThan(
      events.indexOf("SCRAM: source range high"),
    )
    expect(events.indexOf("Scram reset")).toBeGreaterThan(events.indexOf("SCRAM: source range high"))
  })
})

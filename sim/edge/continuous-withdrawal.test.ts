import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"

const SHUTDOWN = ["SA", "SB", "SC", "SD", "SE"] as const
const BLOCKED = "WITHDRAWAL BLOCKED: PERIOD SHORT"

describe("edge: continuous rod withdrawal", () => {
  it("is blocked on a short period, then scrammed, and can be reset once the rods are in", () => {
    // The operator keeps no state of its own: the runner replays the scenario at every speed
    const seen: { blocked?: Snapshot; tripped?: Snapshot } = {}
    const { final } = runScenario({
      preset: "hot-standby",
      seconds: 2100,
      operate: (snapshot, send) => {
        if (snapshot.plantTime === 0) seen.blocked = seen.tripped = undefined
        if (snapshot.scram !== null) {
          seen.tripped ??= snapshot
          if (snapshot.lever === null && snapshot.rods.SA[0] === 0) send({ type: "resetScram" })
          return
        }
        if (seen.tripped !== undefined) return
        if (snapshot.status.includes(BLOCKED)) seen.blocked ??= snapshot
        // The lever is never let go; it is moved on to the next rods once a bank is out
        const bank = SHUTDOWN.find((name) => (snapshot.rods[name][0] as number) < 100)
        const selection = bank ?? "sequence"
        if (snapshot.rodSelection !== selection) send({ type: "selectRods", selection })
        if (snapshot.lever === null) send({ type: "moveRods", direction: "out" })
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
    expect(events.indexOf("Scram reset")).toBeGreaterThan(events.indexOf("SCRAM: source range high"))
  })
})

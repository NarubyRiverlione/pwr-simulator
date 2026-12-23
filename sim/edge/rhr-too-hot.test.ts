import { describe, expect, it } from "vitest"
import type { CommandResult, Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"

const REASON = "Residual heat removal refused: coolant not below 177 °C"

describe("edge: residual heat removal switched on while too hot", () => {
  it("heats up on pump heat, is refused and keeps heating", () => {
    // The operator keeps no state of its own: the runner replays the scenario at every speed
    const seen: { result?: CommandResult; coolant?: number; after?: Snapshot } = {}
    const { final } = runScenario({
      preset: "cold-shutdown",
      seconds: 7.5 * 3600,
      operate: (snapshot, send) => {
        if (snapshot.plantTime === 0) {
          for (const pump of [0, 1, 2, 3]) send({ type: "switchPump", pump, on: true })
          send({ type: "switchResidualHeatRemoval", on: false })
        }
        // The operator tries as soon as the blocked lamp lights
        else if (snapshot.residualHeatRemovalBlocked && !snapshot.status.includes(REASON)) {
          seen.coolant = snapshot.coolantAverage
          seen.result = send({ type: "switchResidualHeatRemoval", on: true })
        } else if (snapshot.status.includes(REASON)) seen.after = snapshot
      },
    })
    expect(seen.result).toEqual({ ok: false, reason: REASON })
    expect(seen.coolant).toBeCloseTo(177, 0)
    expect(seen.after).toMatchObject({ residualHeatRemoval: false })
    expect(seen.after?.status).toContain(REASON)
    expect(final.status).toContain(REASON)
    expect(final.coolantAverage).toBeGreaterThan(178)
    expect(final.heat.residualHeatRemoval).toBe(0)
    expect(final.alarms).toEqual([])
    // Seven and a half plant hours at every speed take longer than the default limit when the whole suite runs
  }, 120_000)
})

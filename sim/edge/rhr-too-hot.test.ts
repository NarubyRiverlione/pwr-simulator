import { describe, expect, it } from "vitest"
import type { CommandResult, Snapshot } from "../../src/engine/index.ts"
import { RHR_REFUSED as REASON } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: residual heat removal switched on while too hot", () => {
  it("heats up on pump heat, is refused and keeps heating", () => {
    const seen: { result?: CommandResult; coolant?: number; after?: Snapshot } = {}
    const scenario = SCENARIOS["rhr-too-hot"]
    const { final } = runScenario({
      ...scenario,
      operate: (snapshot, send) => {
        if (snapshot.status.includes(REASON)) seen.after = snapshot
        scenario.operate?.(snapshot, (command) => {
          const result = send(command)
          if (command.type === "switchResidualHeatRemoval" && command.on) {
            seen.coolant = snapshot.coolantAverage
            seen.result = result
          }
          return result
        })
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

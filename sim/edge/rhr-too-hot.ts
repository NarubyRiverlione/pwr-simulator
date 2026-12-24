/**
 * Residual heat removal switched on while too hot, run once per playback speed. Only hours of heating from cold reach
 * the refusal, so no shorter run can compare the speeds: each has its own test file, and they run side by side.
 */
import { describe, expect, it } from "vitest"
import { PLAYBACK_SPEEDS } from "../../src/engine/index.ts"
import type { CommandResult, Snapshot } from "../../src/engine/index.ts"
import { RHR_REFUSED as REASON } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

export const COMPARED = PLAYBACK_SPEEDS.filter((speed) => speed !== 0)

export function describeTooHot(speed: (typeof COMPARED)[number]): void {
  describe("edge: residual heat removal switched on while too hot", () => {
    // Seven and a half plant hours twice: stepped directly and at the speed. The runner throws when they differ
    it(`heats up on pump heat, is refused and keeps heating, the same at ${speed}×`, () => {
      const seen: { result?: CommandResult; coolant?: number; after?: Snapshot } = {}
      const scenario = SCENARIOS["rhr-too-hot"]
      const { final } = runScenario({
        ...scenario,
        compareSpeeds: [speed],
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
    }, 120_000)
  })
}

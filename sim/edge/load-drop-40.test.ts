/**
 * A load drop from 100 to 40 % (ADR 0023): the operator puts rods in after one or after five minutes.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { DISTURBED_AT } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: the load steps from 100 to 40 % and the operator puts rods in", () => {
  it.each([
    ["load-drop-40", 60],
    ["load-drop-40-slow", 5 * 60],
  ] as const)(
    "%s: rods in after %i s shut the bypass, without a scram or a steam relief valve",
    (name, after) => {
      const seen: Snapshot[] = []
      const { final } = runScenario(SCENARIOS[name], undefined, (s, second) => {
        seen[second] = s
      })
      const shut = seen.findIndex((s, second) => second > DISTURBED_AT + after && s.bypassOpening === 0)
      for (const s of seen) {
        expect(s.scram).toBeNull()
        // Research: the relief valve open 1 and 5 minutes. The built bypass takes more heat than the trial engine's
        expect(s.steamReliefValveOpening).toBe(0)
        // The scram on low primary pressure is at 129.6 bar
        expect(s.pressure).toBeGreaterThan(132)
      }
      expect(seen[DISTURBED_AT + after]?.bypassOpening).toBe(100)
      // Measured: the bypass shut 2.6 minutes after the rods start
      expect((shut - DISTURBED_AT - after) / 60).toBeGreaterThan(1.5)
      expect((shut - DISTURBED_AT - after) / 60).toBeLessThan(3.5)
      expect(final.turbineLoad).toBeCloseTo(40, 1)
      expect(final.bypassOpening).toBe(0)
      expect(Math.abs(final.power - 44)).toBeLessThan(2)
    },
    120_000,
  )
})

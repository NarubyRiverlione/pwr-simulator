/**
 * Synchronising and loading at 1 %/min (ADR 0022): from 10 % the turbine runs up, the breaker closes and the load goes to
 * 60 %. The steam moves from the bypass to the turbine until the bypass is shut, and the rods then keep the coolant on the
 * reference temperature. The runner checks the water and energy balances at every second.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// K the coolant may be off the reference temperature, the band of ADR 0022
const BAND = 2.8

describe("golden: synchronise and load to 60 %", () => {
  it("shuts the bypass and follows the reference temperature up to 60 % turbine load", () => {
    const seen: Snapshot[] = []
    const { final, samples } = runScenario(SCENARIOS["load-up"], undefined, (s, second) => {
      seen[second] = s
    })
    const closed = seen.findIndex((s) => s.breakerClosed)
    const shut = seen.findIndex((s) => s.breakerClosed && s.bypassOpening === 0)
    const loaded = seen.findIndex((s) => s.turbineLoad > 59.9)

    // The breaker closes on the run-up to 3000 rpm, and the load goes from 5 to 60 % at 1 %/min
    expect(closed).toBeGreaterThan(10 * 60)
    expect(closed).toBeLessThan(11 * 60)
    expect(shut).toBeGreaterThan(closed)
    expect(shut - closed).toBeLessThan(5 * 60)
    expect((loaded - closed) / 60).toBeCloseTo(55, 0)

    // The bypass stays shut, the coolant within the band of the reference, and no warning but that on the moisture
    for (const s of seen.slice(shut)) {
      expect(s.bypassOpening).toBe(0)
      expect(Math.abs(s.coolantAverage - s.referenceTemperature)).toBeLessThan(BAND)
    }
    // The reheater stays off, so the exhaust is wet from about 23 % turbine load
    expect(final.log.filter((entry) => entry.kind !== "action").map((entry) => entry.text)).toEqual([
      "Alarm: Exhaust moisture high",
    ])

    expect(seen.length - loaded).toBeGreaterThan(600)
    expect(final.turbineLoad).toBeCloseTo(60, 1)
    expect(Math.abs(final.electricalOutput - 715)).toBeLessThan(10)
    expect(Math.abs(final.power - 59)).toBeLessThan(2)
    expect(final.condensatePumps.filter(Boolean)).toHaveLength(2)
    expect(final.scram).toBeNull()

    const file = new URL("load-up.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      turbineLoad: { value: (s) => s.turbineLoad, within: 0.5 },
      electricalOutput: { value: (s) => s.electricalOutput, within: 5 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
      power: { value: (s) => s.power, within: 1 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.5 },
      primaryPressure: { value: (s) => s.pressure, within: 1 },
      bankD: { value: (s) => s.rods.D[0] as number, within: 2 },
    })
    expect(differences).toEqual([])
  }, 120_000)
})

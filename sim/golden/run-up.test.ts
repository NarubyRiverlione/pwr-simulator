/**
 * The run-up of the turbine at 10 % power (ADR 0021): reset, 500, 1500 and 3000 rpm, held for 10 minutes. The bypass
 * gives up what the turbine takes, and the runner checks the water and energy balances at every second.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// kg/s the fully open bypass passes at 76.3 bar: 40 % of the steam of full load
const BYPASS_FLOW = 0.4 * 1908
// rpm the held speed may be off
const SPEED_WITHIN = 5 // (A)

describe("golden: run the turbine up to 3000 rpm and hold it", () => {
  it("reaches the rated speed and holds it, with the bypass giving up the turbine's steam", () => {
    const seen: Snapshot[] = []
    const { final, samples } = runScenario(SCENARIOS["run-up"], undefined, (s, second) => {
      seen[second] = s
    })
    const start = seen[0] as Snapshot
    const atSpeed = seen.findIndex((s) => Math.abs(s.rotorSpeed - 3000) <= SPEED_WITHIN)

    // 2995 rpm at 300 rpm each minute, and a moment at each stop
    expect(atSpeed).toBeGreaterThan(9.5 * 60)
    expect(atSpeed).toBeLessThan(10.5 * 60)
    const held = seen.slice(atSpeed)
    expect(held.length).toBeGreaterThan(600)
    for (const s of held) expect(Math.abs(s.rotorSpeed - 3000)).toBeLessThanOrEqual(SPEED_WITHIN)

    // Pressure, coolant and power stay all the way
    for (const s of seen) {
      expect(Math.abs(s.steamPressure - start.steamPressure)).toBeLessThan(0.5)
      expect(Math.abs(s.coolantAverage - start.coolantAverage)).toBeLessThan(0.5)
      expect(Math.abs(s.pressure - start.pressure)).toBeLessThan(1)
      expect(Math.abs(s.power - 10)).toBeLessThan(0.5)
    }

    // The steam generators give the same steam, part of it now to the turbine and that much less to the bypass
    expect(Math.abs(final.steamFlow - start.steamFlow)).toBeLessThan(1)
    expect(final.turbineSteamFlow).toBeCloseTo(21.5, 0)
    const givenUp = ((start.bypassOpening - final.bypassOpening) / 100) * BYPASS_FLOW
    expect(Math.abs(givenUp - final.turbineSteamFlow)).toBeLessThan(1)
    // 6 GJ in the rotor at 3000 rpm
    expect(final.rotorEnergy.stored).toBeCloseTo(6000, -1)
    expect(final.turbineTripped).toBe(false)
    expect(final.alarms).toEqual([])

    const file = new URL("run-up.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      rotorSpeed: { value: (s) => s.rotorSpeed, within: 5 },
      turbineValveOpening: { value: (s) => s.turbineValveOpening, within: 0.05 },
      turbineSteamFlow: { value: (s) => s.turbineSteamFlow, within: 1 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.2 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.2 },
      primaryPressure: { value: (s) => s.pressure, within: 0.5 },
      power: { value: (s) => s.power, within: 0.1 },
    })
    expect(differences).toEqual([])
  }, 120_000)
})

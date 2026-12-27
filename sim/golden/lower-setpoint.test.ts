import { describe, expect, it } from "vitest"
import { saturationTemperature } from "../../src/engine/water/index.ts"
import { BY_HAND_AT, LOWERED_SETPOINT } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// K the coolant stands above the steam generator with only the 14 MW of the pumps to pass on, at 150 MW/K
const ABOVE_STEAM = 14 / 150

describe("golden: lower the bypass setpoint with the reactor shut down", () => {
  it("brings steam pressure and coolant temperature down with it", () => {
    const { final, samples } = runScenario(SCENARIOS["lower-setpoint"])
    const before = samples[BY_HAND_AT / 60]
    if (before === undefined) throw new Error("No sample before the change")

    expect(before.steamPressure).toBeCloseTo(76.3, 1)
    expect(final.steamPressure).toBeCloseTo(LOWERED_SETPOINT, 1)
    expect(
      Math.abs(final.coolantAverage - saturationTemperature(LOWERED_SETPOINT) - ABOVE_STEAM),
    ).toBeLessThan(0.2)
    expect(before.coolantAverage - final.coolantAverage).toBeGreaterThan(1.5)
    expect(final.coolantAverage).toBeGreaterThan(289.4)
    expect(final.power).toBeLessThan(0.001)
    expect(final.rods).toEqual(before.rods)
    expect(final.boron).toBe(before.boron)
    expect(final.alarms).toEqual([])

    const file = new URL("lower-setpoint.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.2 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.2 },
      primaryPressure: { value: (s) => s.pressure, within: 0.5 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
    })
    expect(differences).toEqual([])
  })
})

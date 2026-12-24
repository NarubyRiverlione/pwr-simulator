import { describe, expect, it } from "vitest"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const STARTUP = ["intermediate-range", "power-range-low"] as const

describe("golden: raise power from critical to full power", () => {
  it("reaches full power without an alarm or a scram", () => {
    const { final, samples } = runScenario(SCENARIOS["raise-power"])

    expect(final.scram).toBeNull()
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])
    expect(final.alarms).toEqual([])
    expect(final.blockedScrams).toEqual(["source-range", ...STARTUP])
    // Full power, and settled there for the last ten minutes
    for (const sample of samples.slice(-10)) expect(Math.abs(sample.power - 100)).toBeLessThan(1)
    expect(Math.abs(final.coolantAverage - 309)).toBeLessThanOrEqual(2)
    expect(Math.abs(final.hotLeg - 325)).toBeLessThanOrEqual(4)
    expect(Math.abs(final.coldLeg - 290)).toBeLessThanOrEqual(4)
    expect(Math.abs(final.steamPressure - 70)).toBeLessThanOrEqual(1)
    expect(Math.abs(final.fuel - 850)).toBeLessThanOrEqual(50)

    const file = new URL("raise-power.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      power: { value: (s) => s.power, within: 0.01, relative: true },
      reactivity: { value: (s) => s.reactivity, within: 2 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.2 },
      hotLeg: { value: (s) => s.hotLeg, within: 0.2 },
      coldLeg: { value: (s) => s.coldLeg, within: 0.2 },
      fuel: { value: (s) => s.fuel, within: 2 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.1 },
      pressure: { value: (s) => s.pressure, within: 0.2 },
      bankC: { value: (s) => s.rods.C[0] as number, within: 0.5 },
      bankD: { value: (s) => s.rods.D[0] as number, within: 0.5 },
    })
    expect(differences).toEqual([])
  })
})

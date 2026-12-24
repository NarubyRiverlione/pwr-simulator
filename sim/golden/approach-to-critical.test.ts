import { describe, expect, it } from "vitest"
import { HOLD_POWER } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("golden: approach to critical from hot standby", () => {
  it("reaches a steady critical reactor without an alarm or a scram", () => {
    const { final, samples } = runScenario(SCENARIOS["approach-to-critical"])

    expect(samples[0]?.reactivity).toBeGreaterThan(-4400)
    expect(samples[0]?.reactivity).toBeLessThan(-4000)
    expect(final.scram).toBeNull()
    expect(final.alarms).toEqual([])
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])
    expect(final.blockedScrams).toEqual(["source-range"])
    expect(Math.abs(final.reactivity)).toBeLessThanOrEqual(10)
    expect(final.power).toBeGreaterThanOrEqual(HOLD_POWER)
    for (const percent of final.rods.C) expect(Math.abs((percent / 100) * 228 - 70)).toBeLessThanOrEqual(10)

    const file = new URL("approach-to-critical.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      reactivity: { value: (s) => s.reactivity, within: 1 },
      countRate: { value: (s) => s.countRate, within: 0.01, relative: true },
      power: { value: (s) => s.power, within: 0.01, relative: true },
      bankC: { value: (s) => s.rods.C[0] as number, within: 0.5 },
      bankD: { value: (s) => s.rods.D[0] as number, within: 0.5 },
    })
    expect(differences).toEqual([])
  })
})

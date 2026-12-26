import { describe, expect, it } from "vitest"
import { BY_HAND_AT } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"
import { expectPowerToFollowSteam } from "./bands.ts"

describe("golden: more steam by hand at 10 %", () => {
  it("raises reactor power by about as much, with no rod or boron change", () => {
    const { final, samples } = runScenario(SCENARIOS["steam-by-hand"])
    // The steady state in automatic, before the valve is taken by hand, against an hour later
    const before = samples[BY_HAND_AT / 60]
    if (before === undefined) throw new Error("No sample before the change")

    expectPowerToFollowSteam(before, final)
    expect(final.rods).toEqual(before.rods)
    expect(final.boron).toBe(before.boron)
    expect(final.bypassMode).toBe("manual")
    // Cooler, and still above where the bypass will shut off
    expect(final.coolantAverage).toBeLessThan(before.coolantAverage - 1)
    expect(final.coolantAverage).toBeGreaterThan(289.4)
    expect(samples.every((s) => s.bypassMaxOpening === 100)).toBe(true)
    expect(final.alarms).toEqual([])
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])

    const file = new URL("steam-by-hand.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      power: { value: (s) => s.power, within: 0.1 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.2 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.2 },
      steamFlow: { value: (s) => s.steamFlow, within: 1 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
    })
    expect(differences).toEqual([])
  })
})

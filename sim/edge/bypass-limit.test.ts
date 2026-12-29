import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const BYPASS = ["bypass-near-limit", "bypass-at-limit"] as const

describe("edge: power raised past the bypass limit", () => {
  it("warns near the limit, then at it, before the steam relief valve opens", () => {
    const seen = { peak: 0, came: {} as Record<string, Snapshot>, gone: [] as string[] }
    const { final } = runScenario(SCENARIOS["bypass-limit"], undefined, (s) => {
      seen.peak = Math.max(seen.peak, s.steamPressure)
      for (const { id } of s.alarms) seen.came[id] ??= s
      // Once on, neither alarm of the bypass ends
      for (const id of BYPASS)
        if (seen.came[id] && !s.alarms.some((alarm) => alarm.id === id && alarm.state === "new"))
          seen.gone.push(`${id} at ${s.plantTime} s`)
    })

    expect(
      final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram").map(({ text }) => text),
    ).toEqual([
      "Alarm: Bypass near its limit",
      "Alarm: Bypass at its limit",
      "Alarm: Steam relief valve open",
    ])
    expect(seen.gone).toEqual([])

    // Measured: after 2436 s at 36.7 % power, 80 % of the 44.5 % the bypass then takes
    const near = seen.came["bypass-near-limit"] as Snapshot
    expect(near.steamGeneratorHeat / near.bypassLimit).toBeCloseTo(0.8, 2)
    process.stdout.write(`NEAR ${near.plantTime} ${near.power} ${near.bypassLimit}\n`)
    expect(near.power).toBeCloseTo(36.7, 0)
    // Measured: after 4427 s at 45 % power and 76.85 bar, the valve full as the alarm comes. The pressure is just falling, so by the end of that second it is 0.001 % short
    const at = seen.came["bypass-at-limit"] as Snapshot
    expect(at.bypassOpening).toBeCloseTo(100, 2)
    expect(at.power).toBeCloseTo(45, 0)
    expect(at.steamPressure).toBeLessThan(77.5)
    // Measured: after 4634 s at 47 % power
    const relief = seen.came["steam-relief-open"] as Snapshot
    expect(relief.power).toBeCloseTo(47, 0)

    // The reactor settles at the power asked for, the pressure where the relief valve takes what the bypass cannot.
    // Measured: 49.9 %, 79.12 bar, coolant 305.6 °C; the first safety valve, at 82.7 bar, stays shut
    expect(final.scram).toBeNull()
    expect(final.power).toBeCloseTo(50, 0)
    expect(final.steamPressure).toBeCloseTo(79.1, 1)
    expect(final.coolantAverage).toBeCloseTo(305.6, 0)
    expect(final.steamReliefValveOpening).toBeGreaterThan(0)
    expect(seen.peak).toBeLessThan(82.7)
    expect(final.steamSafetyValvesOpen).toBe(0)
  }, 180_000)
})

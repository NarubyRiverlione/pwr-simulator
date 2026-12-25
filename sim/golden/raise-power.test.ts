import { describe, expect, it } from "vitest"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"
import { expectRaisedPlant, expectRaisedPower } from "./bands.ts"

const STARTUP = ["intermediate-range", "power-range-low"] as const

describe("golden: raise power from critical to about 30 %", () => {
  // The operator's rod moves make a long event log, which every playback speed copies and compares each second
  it("reaches about 30 % without an alarm or a scram", { timeout: 120_000 }, () => {
    const { final, samples } = runScenario(SCENARIOS["raise-power"])

    expect(final.scram).toBeNull()
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])
    expect(final.alarms).toEqual([])
    expect(final.blockedScrams).toEqual(["source-range", ...STARTUP])
    // About 30 %, and settled there for the last ten minutes
    for (const sample of samples.slice(-10)) expectRaisedPower(sample)
    expectRaisedPlant(final)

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

import { describe, expect, it } from "vitest"
import { createEngine } from "../../src/engine/index.ts"
import type { Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import type { NamedScenario } from "../scenarios.ts"
import { SCENARIOS } from "../scenarios.ts"
import { expectRaisedPlant, expectRaisedPower } from "./bands.ts"

const STARTUP = ["intermediate-range", "power-range-low"] as const
// No alarm is expected on the way: any alarm in the log or lit fails the run
const EXPECTED_ALARMS: readonly string[] = []

// Runs it, checking every second of plant time and not only the samples and the end
function watch(scenario: NamedScenario) {
  const troubles: string[] = []
  const run = runScenario(scenario, createEngine, (s: Snapshot, second) => {
    const trouble = [
      s.scram !== null && "scram",
      (s.marginToBoiling <= 0 || s.end !== null) && "boiling or session ended",
      (s.pressurizerReliefValvesOpen || s.pressurizerSafetyValvesOpen) && "valve open",
    ].filter((t) => t !== false)
    if (trouble.length > 0 && troubles.length < 5) troubles.push(`${second} s: ${trouble.join(", ")}`)
  })
  expect(troubles).toEqual([])
  const { log } = run.final
  expect(log.filter((e) => e.kind === "scram" || e.kind === "end")).toEqual([])
  expect(log.filter((e) => e.kind === "alarm").map((e) => e.text)).toEqual(EXPECTED_ALARMS)
  expect(run.final.alarms).toEqual([])
  expect(run.final.blockedScrams).toEqual(["source-range", ...STARTUP])
  return run
}

// Settled at about 30 % for the last ten minutes
function expectSettled(final: Snapshot, samples: readonly Snapshot[]) {
  for (const sample of samples.slice(-10)) expectRaisedPower(sample)
  expectRaisedPlant(final)
}

describe("golden: start up from cold shutdown to about 30 %", () => {
  // Sixteen hours of plant time, stepped once
  it("heats up, goes critical and holds about 30 % in one session", { timeout: 600_000 }, () => {
    const { final, samples } = watch(SCENARIOS["start-up"])

    expectSettled(final, samples)

    // Every half hour of the heat-up, then every minute from just before the rods move
    const kept = samples.filter((_, minute) => minute % 30 === 0 || minute >= 13.5 * 60)
    const file = new URL("start-up.json", import.meta.url)
    const differences = compareRecorded(file, kept, {
      power: { value: (s) => s.power, within: 0.01, relative: true },
      reactivity: { value: (s) => s.reactivity, within: 5 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      pressure: { value: (s) => s.pressure, within: 0.5 },
      fuel: { value: (s) => s.fuel, within: 2 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.5 },
      bankC: { value: (s) => s.rods.C[0] as number, within: 0.5 },
      bankD: { value: (s) => s.rods.D[0] as number, within: 0.5 },
    })
    expect(differences).toEqual([])
  })

  // The runner itself throws when a playback speed gives another result
  it("runs the same at every playback speed", { timeout: 120_000 }, () => {
    const { final, samples } = watch(SCENARIOS["start-up-short"])
    expectSettled(final, samples)
  })
})

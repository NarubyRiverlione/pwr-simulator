import { describe, expect, it } from "vitest"
import type { Command, CommandResult, Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"

const STARTUP = ["intermediate-range", "power-range-low"] as const

// A scripted operator who keeps nothing of its own: the runner replays the scenario at every speed.
// Blocks the startup scrams once it may, then holds a small reactivity that shrinks towards full power.
function operate(snapshot: Snapshot, send: (command: Command) => CommandResult) {
  for (const scram of STARTUP)
    if (snapshot.blockableScrams.includes(scram) && !snapshot.blockedScrams.includes(scram))
      send({ type: "blockScram", scram, on: true })
  if (snapshot.rodSelection !== "sequence") send({ type: "selectRods", selection: "sequence" })

  // pcm the operator aims for: three per percent still to go, at most 40
  const target = Math.min(3 * (100 - snapshot.power), 40)
  const rising = snapshot.period !== null && snapshot.period > 0 && snapshot.period < 100
  let wanted: "in" | "out" | null = null
  if (snapshot.reactivity < target - 1 && snapshot.power < 99.5 && !rising) wanted = "out"
  else if (snapshot.reactivity > target + 5 || snapshot.power > 100.5) wanted = "in"

  if (wanted === null) {
    if (snapshot.lever !== null) send({ type: "releaseRods" })
  } else if (snapshot.lever !== wanted) send({ type: "moveRods", direction: wanted })
}

describe("golden: raise power from critical to full power", () => {
  it("reaches full power without an alarm or a scram", () => {
    const { final, samples } = runScenario({ preset: "critical", seconds: 3600, operate })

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

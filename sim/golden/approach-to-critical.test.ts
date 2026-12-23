import { describe, expect, it } from "vitest"
import type { CommandResult, Command, Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"

const SHUTDOWN = ["SA", "SB", "SC", "SD", "SE"] as const

// Percent power at which the operator stops and holds the reactor critical, as in the critical preset
const HOLD_POWER = 0.001

// A scripted operator who keeps nothing of its own: the runner replays the scenario at every speed.
// Shutdown banks first, then the sequence towards a small positive reactivity, block the source range, level off.
function operate(snapshot: Snapshot, send: (command: Command) => CommandResult) {
  if (snapshot.blockableScrams.includes("source-range") && snapshot.blockedScrams.length === 0)
    send({ type: "blockScram", scram: "source-range", on: true })

  const bank = SHUTDOWN.find((name) => snapshot.rods[name].some((percent) => percent < 100))
  const selection = bank ?? "sequence"
  if (snapshot.rodSelection !== selection) send({ type: "selectRods", selection })

  // pcm the operator aims for: a little above critical to climb, critical once high enough
  const target = snapshot.power < HOLD_POWER ? 40 : 0
  let wanted: "in" | "out" | null = null
  // Close to critical the operator waits while the period is short, long before the block at 30 s
  const { reactivity, period } = snapshot
  const rising = reactivity > -300 && period !== null && period > 0 && period < 100
  if (bank !== undefined || (reactivity < target - 10 && !rising)) wanted = "out"
  else if (snapshot.reactivity > target + 10) wanted = "in"

  if (wanted === null) {
    if (snapshot.lever !== null) send({ type: "releaseRods" })
  } else if (snapshot.lever !== wanted) send({ type: "moveRods", direction: wanted })
}

describe("golden: approach to critical from hot standby", () => {
  it("reaches a steady critical reactor without an alarm or a scram", () => {
    const { final, samples } = runScenario({ preset: "hot-standby", seconds: 2700, operate })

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

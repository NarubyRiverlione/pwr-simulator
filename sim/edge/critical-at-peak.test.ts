/**
 * The exercise "Critical at the peak" (#150) can be done: an operator brings it to 1 % power and holds it there with
 * rods and boron alone while the xenon falls. Level control does the rest.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { PEAK_C_LOW, PEAK_POWER } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const HOUR = 3600
// The raise is over by then
const HELD_FROM = HOUR / 2

describe("edge: critical at the xenon peak, held at 1 %", () => {
  it("holds 1 % for eight and a half hours with rods and boron, without a scram", () => {
    const held: Snapshot[] = []
    const { final } = runScenario(SCENARIOS["critical-at-peak"], undefined, (snapshot, second) => {
      if (second >= HELD_FROM) held.push(snapshot)
    })

    // The only alarm is the one of the low boron it starts with
    const events = final.log.filter((entry) => entry.kind !== "action").map(({ text }) => text)
    expect(events).toEqual(["Alarm: Cold shutdown margin low"])
    expect(final.end).toBeNull()

    for (const s of held) {
      expect(Math.abs(s.power - PEAK_POWER)).toBeLessThan(0.1)
      // The control banks stay well in their range
      expect(s.rods.C[0] as number).toBeGreaterThan(PEAK_C_LOW - 2)
      expect(s.rods.C[0] as number).toBeLessThan(35)
    }
    // The xenon that falls is made up for with boron
    const first = held[0] as Snapshot
    expect(first.xenon - final.xenon).toBeGreaterThan(900)
    expect(final.boron - first.boron).toBeGreaterThan(50)
    expect(final.boron - first.boron).toBeLessThan(80)
  }, 300_000)

  // The runner itself throws when a playback speed gives another result
  it("runs the same at every playback speed", { timeout: 300_000 }, () => {
    const { final } = runScenario(SCENARIOS["critical-at-peak-short"])
    expect(final.scram).toBeNull()
    expect(Math.abs(final.power - PEAK_POWER)).toBeLessThan(0.1)
  })
})

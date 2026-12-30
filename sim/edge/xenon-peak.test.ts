/**
 * The two ends of the xenon range (#148). Without xenon, from hot standby to power is covered by
 * golden "runs the same at every playback speed" in ../golden/start-up.test.ts and by chapters 2 to 4 and the run on the
 * bypass of ../golden/procedure.test.ts. Here is the other end: the most xenon a session starts with, its decay, and a
 * shutdown on the boron diluted against it.
 */
import { describe, expect, it } from "vitest"
import { coldShutdownMargin } from "../../src/engine/core/reactivity.ts"
import type { Snapshot } from "../../src/engine/index.ts"
import { BORATE_AFTER, RAISED_POWER, SHUTDOWN_BORON } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS, XENON_SHORT_SHUT_AT, XENON_SHUT_AT } from "../scenarios.ts"

const HOUR = 3600
// The raise is over by then
const HELD_FROM = 9 * HOUR
const WARNING = "cold-margin-low"

const warned = ({ alarms }: Snapshot) => alarms.some(({ id, state }) => id === WARNING && state !== "cleared")

// The run, with the snapshot at which the warning came on and went out and those of the held power
function watch(name: "xenon-peak" | "xenon-peak-short", heldFrom: number, shutAt: number) {
  const seen = {
    held: [] as Snapshot[],
    on: undefined as Snapshot | undefined,
    off: undefined as Snapshot | undefined,
  }
  const at: Record<number, Snapshot> = {}
  const run = runScenario(SCENARIOS[name], undefined, (s, second) => {
    if (warned(s)) seen.on ??= s
    else if (seen.on) seen.off ??= s
    if (second >= heldFrom && second <= shutAt && second % 60 === 0) seen.held.push(s)
    if (second === shutAt || second === shutAt + BORATE_AFTER) at[second] = s
  })
  return { ...run, ...seen, shut: at[shutAt] as Snapshot, borating: at[shutAt + BORATE_AFTER] as Snapshot }
}

describe("edge: the most xenon a session starts with", () => {
  // Seventeen and a half hours of plant time, stepped once
  it("goes critical by dilution, holds power while the xenon falls, and borates back after a shutdown", () => {
    const { final, samples, held, on, off, shut, borating } = watch("xenon-peak", HELD_FROM, XENON_SHUT_AT)

    // The only scram is the operator's, and the warning is the only alarm before it
    const events = final.log.filter((entry) => entry.kind !== "action").map(({ text }) => text)
    expect(events.slice(0, 2)).toEqual(["Alarm: Cold shutdown margin low", "SCRAM: manual"])
    expect(final.log.filter((entry) => entry.kind === "scram")).toHaveLength(1)
    expect(final.end).toBeNull()

    // Critical with about 450 ppm, less dilution than to the 395 ppm of the peak itself, after about 7.5 hours
    const critical = samples.find(({ power }) => power >= 1) as Snapshot
    expect(critical.plantTime / HOUR).toBeGreaterThan(6.5)
    expect(critical.plantTime / HOUR).toBeLessThan(9)
    expect(Math.abs(critical.boron - 450)).toBeLessThan(15)

    // Power held while the xenon falls by about 1500 pcm, with boron going in and the rods in their range
    const first = held[0] as Snapshot
    expect(first.xenon - shut.xenon).toBeGreaterThan(1400)
    expect(shut.boron - first.boron).toBeGreaterThan(100)
    for (const s of held) {
      expect(Math.abs(s.power - RAISED_POWER)).toBeLessThan(1.5)
      expect(Math.abs((s.rods.C[0] as number) - 34)).toBeLessThan(10)
    }

    // The warning is on during the dilution, while the cold core would still be well subcritical
    expect(on?.boron).toBeCloseTo(682, 0)
    expect(coldShutdownMargin(on?.boron ?? 0)).toBeGreaterThan(500)
    // Shut down, it is still on, and the cold core without xenon would be critical
    expect(warned(borating)).toBe(true)
    expect(coldShutdownMargin(borating.boron)).toBeLessThan(0)
    // Borating clears it and gives back the margin
    expect(off?.plantTime).toBeGreaterThan(XENON_SHUT_AT + BORATE_AFTER)
    expect(off?.boron).toBeCloseTo(689, 0)
    expect(warned(final)).toBe(false)
    expect(final.injection).toBeNull()
    expect(Math.abs(final.boron - SHUTDOWN_BORON)).toBeLessThan(3)
    expect(coldShutdownMargin(final.boron)).toBeGreaterThan(1000)
  }, 900_000)

  // The runner itself throws when a playback speed gives another result
  it("runs the same at every playback speed", { timeout: 300_000 }, () => {
    const { final, held } = watch("xenon-peak-short", XENON_SHORT_SHUT_AT, XENON_SHORT_SHUT_AT)
    expect(final.log.filter((entry) => entry.kind === "scram").map(({ text }) => text)).toEqual([
      "SCRAM: manual",
    ])
    expect(Math.abs((held[0]?.power ?? 0) - RAISED_POWER)).toBeLessThan(1.5)
  })
})

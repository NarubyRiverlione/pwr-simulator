import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { RELIEF_EVERY, RELIEF_FROM } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// Seconds over which the rate is measured, and how far apart the measurements are
const WINDOW = 1800
const APART = 300

describe("golden: cool down on the steam relief valves without a condenser", () => {
  it("loses the condenser, cools at about 28 K/h and hands over to residual heat removal", () => {
    const coolant: number[] = []
    const moves: number[] = []
    const openings: number[] = []
    const seen = {
      reopened: false,
      safety: 0,
      reactivity: -Infinity,
      takenOver: undefined as Snapshot | undefined,
    }
    let start: Snapshot | undefined
    // The water balance is checked by the runner at every second
    const { final, samples } = runScenario(SCENARIOS["relief-cool-down"], undefined, (s) => {
      start ??= s
      coolant[s.plantTime] = s.coolantAverage
      seen.safety = Math.max(seen.safety, s.steamSafetyValvesOpen)
      seen.reactivity = Math.max(seen.reactivity, s.reactivity)
      // Past the 5 s the bypass valve takes to close
      if (s.plantTime > RELIEF_FROM) seen.reopened ||= s.bypassOpening > 0
      if (s.residualHeatRemoval) seen.takenOver ??= s
      else if (s.steamReliefValveOpening !== (openings.at(-1) ?? 0)) {
        moves.push(s.plantTime)
        openings.push(s.steamReliefValveOpening)
      }
    })
    const before = start as Snapshot
    const takenOver = seen.takenOver as Snapshot

    // The condenser shut-off shut the bypass: the operator never touched it
    expect(samples[1]?.bypassOpening).toBeGreaterThan(0)
    expect(final).toMatchObject({
      bypassMode: "automatic",
      condenserShutOff: true,
      condenserShutOffCause: "cooling water",
      bypassOpening: 0,
    })
    expect(seen.reopened).toBe(false)
    expect(final.log.filter(({ text }) => /bypass/i.test(text))).toEqual([])

    // By hand, moved now and then only, and further open as the pressure falls
    expect(moves.length).toBeGreaterThan(10)
    for (const [i, time] of moves.slice(1).entries())
      expect(time - (moves[i] as number)).toBeGreaterThanOrEqual(RELIEF_EVERY - 1)
    expect(openings.at(-1)).toBeGreaterThan(5 * (openings[0] as number))

    // About 28 K/h over any half hour, from the first half hour, in which the cooling gets going, to the handover.
    // Measured: 27.6 to 29.9 K/h
    const rates: number[] = []
    for (let from = RELIEF_FROM + WINDOW; from + WINDOW < takenOver.plantTime; from += APART)
      rates.push(((coolant[from] as number) - (coolant[from + WINDOW] as number)) * (3600 / WINDOW))
    expect(rates.length).toBeGreaterThan(30)
    expect(Math.min(...rates)).toBeGreaterThan(26)
    expect(Math.max(...rates)).toBeLessThan(31)

    // Measured: after 15059 s at 176.9 °C and 28.0 bar
    expect(takenOver.plantTime).toBeGreaterThan(3.9 * 3600)
    expect(takenOver.plantTime).toBeLessThan(4.5 * 3600)
    expect(takenOver.coolantAverage).toBeLessThan(177)
    expect(takenOver.pressure).toBeLessThan(30)
    // It takes all its 30 MW and cools on, with the relief valves shut
    expect(final.heat.residualHeatRemoval).toBeCloseTo(30, 1)
    expect(final.coolantAverage).toBeLessThan(takenOver.coolantAverage - 10)
    expect(final.steamReliefValveOpening).toBe(0)

    expect(final.scram).toBeNull()
    expect(final.end).toBeNull()
    expect(seen.safety).toBe(0)
    expect(seen.reactivity).toBeLessThan(-3000)

    // The steam lost to the atmosphere comes out of the tank and the hotwell, but for what the steam generators give up
    const lost = final.condensate.lost
    const taken = final.steamWater.held - before.steamWater.held
    const drop =
      before.condensate.tank + before.condensate.hotwell - final.condensate.tank - final.condensate.hotwell
    expect(lost).toBeGreaterThan(200_000)
    expect(final.condensate.tank).toBeLessThan(before.condensate.tank - 100_000)
    expect(Math.abs(drop - lost - taken)).toBeLessThan(0.01 * lost)

    // Below 150 bar as the coolant shrinks and the pressure setpoint follows it down
    expect(final.alarms).toEqual([
      { id: "pressure-low", state: "new" },
      // Shut at the handover
      { id: "steam-relief-open", state: "cleared" },
      // Taken into service with all four pumps running
      { id: "rhr-on", state: "new" },
    ])
    expect(
      final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram").map(({ text }) => text),
    ).toEqual([
      "Alarm: Steam relief valve open",
      "Alarm: Pressurizer pressure low",
      "Alarm: RHR on, no heat-up",
    ])

    const file = new URL("relief-cool-down.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      pressure: { value: (s) => s.pressure, within: 0.5 },
      pressurizerLevel: { value: (s) => s.pressurizerLevel, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.2 },
      steamReliefValveOpening: { value: (s) => s.steamReliefValveOpening, within: 0.5 },
      hotwellLevel: { value: (s) => s.hotwellLevel, within: 0.5 },
      tankContent: { value: (s) => s.tankContent, within: 2 },
      reactivity: { value: (s) => s.reactivity, within: 5 },
    })
    expect(differences).toEqual([])
  }, 60_000)

  it("gives the same at every playback speed", () => {
    const { final } = runScenario(SCENARIOS["relief-cool-down-short"])
    expect(final.steamReliefValveMode).toBe("manual")
    expect(final.condenserShutOff).toBe(true)
    expect(final.coolantAverage).toBeLessThan(290)
  }, 60_000)
})

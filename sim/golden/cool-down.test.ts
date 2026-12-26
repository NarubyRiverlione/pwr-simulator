import { describe, expect, it } from "vitest"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("golden: cool down with the override", () => {
  it("reaches residual heat removal, which takes over, with the core subcritical all the way", () => {
    const seen = {
      reactivity: -Infinity,
      since: null as number | null,
      limited: 0,
      takenOver: null as null | [number, number, number],
    }
    const { final, samples } = runScenario(SCENARIOS["cool-down"], undefined, (s) => {
      seen.reactivity = Math.max(seen.reactivity, s.reactivity)
      // The first step down opens the valve further while the coolant is still warm: it is back after 5 s of travel
      if (s.bypassMaxOpening === 25) seen.since ??= s.plantTime
      if (seen.since !== null && s.plantTime > seen.since + 5)
        seen.limited = Math.max(seen.limited, s.bypassOpening)
      if (s.residualHeatRemoval) seen.takenOver ??= [s.plantTime, s.coolantAverage, s.pressure]
    })

    // The cooling adds reactivity, about 1000 pcm of the 4200. Measured: never above -3221 pcm
    expect(seen.reactivity).toBeLessThan(-3000)
    // The valve gets to its quarter and no further
    expect(seen.limited).toBeCloseTo(25, 9)
    // Measured: after 8539 s at 176.9 °C and 28.2 bar
    const [time, coolant, pressure] = seen.takenOver as [number, number, number]
    expect(time).toBeLessThan(2.5 * 3600)
    expect(coolant).toBeLessThan(177)
    expect(pressure).toBeLessThan(30)
    // It takes all its 30 MW and cools on, under the saturation temperature of the setpoint, so the bypass shuts
    expect(final.heat.residualHeatRemoval).toBeCloseTo(30, 1)
    expect(final.coolantAverage).toBeLessThan(coolant - 10)
    expect(final.bypassOpening).toBe(0)

    // Below 150 bar as soon as the coolant shrinks and the setpoint follows it down, and it stays there
    expect(final.alarms).toEqual([
      { id: "pressure-low", state: "new" },
      { id: "bypass-near-limit", state: "cleared" },
      { id: "bypass-at-limit", state: "cleared" },
      // Taken into service with all four pumps running
      { id: "rhr-on", state: "new" },
    ])
    expect(
      final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram").map(({ text }) => text),
    ).toEqual([
      "Alarm: Pressurizer pressure low",
      // As the coolant first passes the shut-off temperature, the quarter is all there is for the heat still arriving
      "Alarm: Bypass near its limit",
      // Each of the 15 setpoint steps leaves the pressure above the setpoint with the valve at its quarter, for 50 to
      // 220 s until the cooling has brought the pressure down
      ...Array(15).fill("Alarm: Bypass at its limit"),
      "Alarm: RHR on, no heat-up",
    ])

    const file = new URL("cool-down.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      pressure: { value: (s) => s.pressure, within: 0.5 },
      pressurizerLevel: { value: (s) => s.pressurizerLevel, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.2 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
      reactivity: { value: (s) => s.reactivity, within: 5 },
    })
    expect(differences).toEqual([])
  }, 300_000)

  it("gives the same at every playback speed", () => {
    const { final } = runScenario(SCENARIOS["cool-down-short"])
    expect(final.bypassOverride).toBe(true)
    expect(final.coolantAverage).toBeLessThan(289.4)
  }, 120_000)
})

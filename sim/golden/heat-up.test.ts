import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { saturationTemperature } from "../../src/engine/water/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const HOUR = 3600

// What has been seen on the way; reset at the start, as the runner replays the scenario
type Seen = {
  reached: number | null
  margin: number
  valveOpened: boolean
  // bar of steam when the bypass first opened, and the most it came to
  opened: number | null
  most: number
}

// The scenario's operator, watched over the shoulder
function watched(seen: Seen) {
  const { operate } = SCENARIOS["heat-up"]
  return (snapshot: Snapshot, send: Parameters<NonNullable<typeof operate>>[1]) => {
    if (snapshot.plantTime === 0)
      Object.assign(seen, { reached: null, margin: Infinity, valveOpened: false, opened: null, most: 0 })
    seen.most = Math.max(seen.most, snapshot.steamPressure)
    if (snapshot.bypassOpening > 0) seen.opened ??= snapshot.steamPressure
    seen.margin = Math.min(seen.margin, saturationTemperature(snapshot.pressure) - snapshot.hotLeg)
    seen.valveOpened ||= snapshot.pressurizerReliefValvesOpen || snapshot.pressurizerSafetyValvesOpen
    // Hot standby: the steam generator steams and the pressure has arrived
    if (seen.reached === null && snapshot.steamFlow > 0 && snapshot.pressure > 154)
      seen.reached = snapshot.plantTime
    operate?.(snapshot, send)
  }
}

describe("golden: heat up from cold shutdown to hot standby", () => {
  it("arrives on pump heat in 14 ± 3 hours without boiling or an open valve, with only the RHR warning", () => {
    const seen: Seen = { reached: null, margin: Infinity, valveOpened: false, opened: null, most: 0 }
    const { final, samples } = runScenario({ ...SCENARIOS["heat-up"], operate: watched(seen) })

    expect(seen.reached).toBeGreaterThan(11 * HOUR)
    expect(seen.reached).toBeLessThan(17 * HOUR)
    expect(seen.margin).toBeGreaterThan(15)
    expect(seen.valveOpened).toBe(false)
    // The bypass stays shut until the setpoint, then takes over short of the steam relief valves
    expect(seen.opened).toBeGreaterThanOrEqual(76.3)
    expect(seen.most).toBeLessThan(78.6)
    // Shut off while cold, and open again by itself: the operator never touches the bypass
    expect(samples[0]?.bypassMaxOpening).toBe(0)
    expect(final.bypassMaxOpening).toBe(100)
    expect(final.bypassOpening).toBeGreaterThan(0)
    expect(final.log.filter((entry) => entry.text.startsWith("Bypass"))).toEqual([])
    // The operator takes RHR out a second after the fourth pump starts, and nobody acknowledges
    expect(final.alarms).toEqual([{ id: "rhr-on", state: "cleared" }])
    expect(
      final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram").map(({ text }) => text),
    ).toEqual(["Alarm: RHR on, no heat-up"])
    expect(final.coolantAverage).toBeCloseTo(291.8, 1)
    expect(final.pressure).toBeCloseTo(155, 0)
    expect(final.steamPressure).toBeCloseTo(76, 0)
    // The turbine is ready to roll (ADR 0012, M3.1): on turning gear, with oil, sealed and with vacuum
    expect([final.turningGear, final.rotorSpeed]).toEqual([true, 5])
    expect([final.lubeOilPressure, final.jackingOilPressure]).toEqual([1.1, 90])
    expect([final.glandSteam, final.glandSteamPressure]).toEqual([true, 100])
    expect(final.condenserPressure).toBeLessThan(150)
    expect(final.condenserShutOff).toBe(false)
    // 14 MW of pump heat over the 2.72 MJ/kg from the 12 °C water of the start-up feed pump to steam
    expect(final.steamFlow).toBeCloseTo(5.1, 0)
    expect(final.heat).toMatchObject({ pumps: 14, residualHeatRemoval: 0 })

    const file = new URL("heat-up.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      pressure: { value: (s) => s.pressure, within: 0.5 },
      pressurizerLevel: { value: (s) => s.pressurizerLevel, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.5 },
      steamFlow: { value: (s) => s.steamFlow, within: 0.5 },
      reactivity: { value: (s) => s.reactivity, within: 5 },
    })
    expect(differences).toEqual([])
    // Fifteen plant hours and their replay
  }, 1_800_000)
})

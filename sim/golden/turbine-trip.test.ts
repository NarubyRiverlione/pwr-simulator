/**
 * A trip by hand at 3000 rpm, left alone (ADR 0021): the bypass takes the steam back, the rotor coasts down, the lube
 * oil pump starts from standby and the jacking oil pump again, and the turning gear engages. No alarm comes on.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("golden: a turbine trip at 3000 rpm, left alone", () => {
  it("hands the steam back to the bypass and coasts down onto the turning gear", () => {
    const seen: Snapshot[] = []
    const { final, samples } = runScenario(SCENARIOS["turbine-trip"], undefined, (s, second) => {
      seen[second] = s
    })
    const before = seen[AT_SPEED] as Snapshot
    const after = seen.slice(AT_SPEED + 1)
    const first = (found: (s: Snapshot) => boolean) => after.find(found) as Snapshot

    expect(before.rotorSpeed).toBeCloseTo(3000, 0)
    expect(before).toMatchObject({
      lubeOilSwitch: "standby",
      lubeOilPump: false,
      jackingOilPumpRunning: false,
    })

    // The bypass has the steam back within seconds, and the plant barely notices
    const settling = seen[AT_SPEED + 30] as Snapshot
    expect(settling).toMatchObject({ turbineTripped: true, turbineTripCause: "by hand", turbineSteamFlow: 0 })
    expect(settling.bypassOpening - before.bypassOpening).toBeGreaterThan(2)
    for (const s of after) {
      expect(Math.abs(s.coolantAverage - before.coolantAverage)).toBeLessThan(0.5)
      expect(s.steamPressure).toBeLessThan(77)
      // The bearings never run short of oil
      expect(s.lubeOilPressure).toBeGreaterThanOrEqual(0.8)
    }

    // The standby pump below the shaft oil pump, the jacking oil pump below 600 rpm
    const standby = first((s) => s.lubeOilPump)
    expect(standby.rotorSpeed).toBeGreaterThan(2500)
    expect(standby.rotorSpeed).toBeLessThan(2700)
    const jacking = first((s) => s.jackingOilPumpRunning)
    expect(jacking.rotorSpeed).toBeGreaterThan(550)
    expect(jacking.rotorSpeed).toBeLessThan(600)

    // About 81 minutes after the trip the turning gear has the rotor
    const geared = first((s) => s.turningGearEngaged)
    expect((geared.plantTime - AT_SPEED) / 60).toBeGreaterThan(75)
    expect((geared.plantTime - AT_SPEED) / 60).toBeLessThan(90)
    expect(final).toMatchObject({
      rotorSpeed: 5,
      turningGearEngaged: true,
      lubeOilPump: true,
      jackingOilPumpRunning: true,
      glandSteam: true,
      scram: null,
      alarms: [],
    })

    const file = new URL("turbine-trip.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      rotorSpeed: { value: (s) => s.rotorSpeed, within: 5 },
      lubeOilPressure: { value: (s) => s.lubeOilPressure, within: 0.05 },
      jackingOilPressure: { value: (s) => s.jackingOilPressure, within: 1 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.2 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.2 },
      primaryPressure: { value: (s) => s.pressure, within: 0.5 },
    })
    expect(differences).toEqual([])
  }, 300_000)
})

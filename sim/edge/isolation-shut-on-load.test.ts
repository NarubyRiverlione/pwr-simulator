import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { LOADED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: the isolation valves shut with the turbine on load below 50 % reactor power", () => {
  it("trips the turbine, opens the breaker and leaves the steam to the relief valve, without a scram", () => {
    let before: Snapshot | undefined
    let tripped: Snapshot | undefined
    let peak = 0
    let relief = 0
    const { final } = runScenario(SCENARIOS["isolation-shut-on-load"], undefined, (s) => {
      if (s.plantTime === LOADED) before = s
      if (s.plantTime > LOADED) tripped ??= s.turbineTripped ? s : undefined
      peak = Math.max(peak, s.steamPressure)
      relief = Math.max(relief, s.steamReliefValveOpening)
    })

    expect(before).toMatchObject({ breakerClosed: true })
    expect(before?.turbineLoad).toBeCloseTo(30, 6)
    // Measured: 31.9 %
    expect(before?.power).toBeCloseTo(31.9, 0)
    // In the second of the switch, all of it at once
    expect(tripped?.plantTime).toBeLessThanOrEqual(LOADED + 1)
    expect(tripped).toMatchObject({
      turbineTripCause: "isolation valves shut",
      breakerClosed: false,
      turbineLoad: 0,
      turbineSteamFlow: 0,
      electricalOutput: 0,
      loadSetpoint: 5,
      loadRate: 1,
    })
    expect(final.rotorSpeed).toBeLessThan(2000)
    expect(final.scram).toBeNull()
    // Measured: the relief valve 53 % open at most, 79.7 bar, no safety valve
    expect(relief).toBeGreaterThan(30)
    expect(peak).toBeLessThan(82.7)
    expect(alarms(final)).toContain("Alarm: Turbine trip: isolation valves shut")
    expect(alarms(final)).toContain("Alarm: Steam relief valve open")
  }, 120_000)
})

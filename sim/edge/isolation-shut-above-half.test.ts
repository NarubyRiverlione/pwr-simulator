import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { SETTLED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: the isolation valves shut with the turbine on load above 50 % reactor power", () => {
  it("scrams on the turbine trip", () => {
    let before: Snapshot | undefined
    let steam = 0
    let relief = 0
    let safety = 0
    let pressurizer = 0
    const { final } = runScenario(SCENARIOS["isolation-shut-above-half"], undefined, (s) => {
      if (s.plantTime === SETTLED) before = s
      if (s.plantTime <= SETTLED) return
      steam = Math.max(steam, s.steamPressure)
      relief = Math.max(relief, s.steamReliefValveOpening)
      safety = Math.max(safety, s.steamSafetyValvesOpen)
      pressurizer = Math.max(pressurizer, s.pressure)
    })

    // Measured: 52.3 % at 52 % turbine load
    expect(before).toMatchObject({ scram: null })
    expect(before?.power).toBeCloseTo(52.3, 0)
    expect(final).toMatchObject({
      scram: "turbine trip",
      turbineTripCause: "isolation valves shut",
      breakerClosed: false,
    })
    // Measured: the relief valve 66 % open at most, 79.9 bar, no safety valve
    expect(relief).toBeGreaterThan(30)
    expect(steam).toBeLessThan(82.7)
    expect(safety).toBe(0)
    expect(final.power).toBeLessThan(1)
    // The warning comes during the loading, where the scripted rods lag behind at 5 %/min
    expect(alarms(final).slice(0, 4)).toEqual([
      "Alarm: Coolant off programme",
      "Alarm: Exhaust moisture high",
      "SCRAM: turbine trip",
      "Alarm: Turbine trip: isolation valves shut",
    ])
    expect(final.alarms.map(({ id }) => id)).toEqual(expect.arrayContaining(["scram", "turbine-trip"]))
  }, 120_000)
})

import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { SETTLED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: a turbine trip just below 50 % reactor power", () => {
  it("leaves the steam to the bypass and the relief valves, without a scram", () => {
    let before: Snapshot | undefined
    let steam = 0
    let relief = 0
    let safety = 0
    let pressurizer = 0
    const { final } = runScenario(SCENARIOS["trip-below-half"], undefined, (s) => {
      if (s.plantTime === SETTLED) before = s
      if (s.plantTime <= SETTLED) return
      steam = Math.max(steam, s.steamPressure)
      relief = Math.max(relief, s.steamReliefValveOpening)
      safety = Math.max(safety, s.steamSafetyValvesOpen)
      pressurizer = Math.max(pressurizer, s.pressure)
    })

    expect(before).toMatchObject({ breakerClosed: true, scram: null })
    // Measured: 48.6 % at 48 % turbine load
    expect(before?.turbineLoad).toBeCloseTo(48, 6)
    expect(before?.power).toBeCloseTo(48.6, 0)
    expect(final).toMatchObject({ scram: null, turbineTripCause: "by hand", breakerClosed: false })
    // Measured: the relief valve 48 % open at most, 79.6 bar, no safety valve, 161.9 bar in the pressurizer, and the
    // reactor at 46.5 % after 15 minutes
    expect(relief).toBeGreaterThan(30)
    expect(steam).toBeLessThan(82.7)
    expect(safety).toBe(0)
    expect(pressurizer).toBeLessThan(165.5)
    expect(final.power).toBeCloseTo(46.5, 0)
    expect(alarms(final)).toContain("Alarm: Steam relief valve open")
    expect(alarms(final).filter((text) => text.startsWith("SCRAM"))).toEqual([])
  }, 120_000)
})

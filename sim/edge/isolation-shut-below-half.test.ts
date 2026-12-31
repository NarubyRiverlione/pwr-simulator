import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { SETTLED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: the isolation valves shut with the turbine on load just below 50 % reactor power", () => {
  it("opens the relief valves fully and lifts a safety valve, without a scram", () => {
    let before: Snapshot | undefined
    let steam = 0
    let relief = 0
    let safety = 0
    let pressurizer = 0
    const { final } = runScenario(SCENARIOS["isolation-shut-below-half"], undefined, (s) => {
      if (s.plantTime === SETTLED) before = s
      if (s.plantTime <= SETTLED) return
      steam = Math.max(steam, s.steamPressure)
      relief = Math.max(relief, s.steamReliefValveOpening)
      safety = Math.max(safety, s.steamSafetyValvesOpen)
      pressurizer = Math.max(pressurizer, s.pressure)
    })

    // Measured: 44.9 % at 44 % turbine load
    expect(before?.power).toBeCloseTo(44.9, 0)
    expect(final).toMatchObject({
      scram: null,
      turbineTripCause: "isolation valves shut",
      breakerClosed: false,
    })
    // Measured: 82.7 bar, one safety valve, 162.0 bar in the pressurizer, and the reactor at 37.8 % after 15 minutes
    expect(relief).toBe(100)
    expect(safety).toBe(1)
    expect(steam).toBeCloseTo(82.6, 0)
    expect(pressurizer).toBeLessThan(165.5)
    expect(final.power).toBeCloseTo(37.8, 0)
    expect(alarms(final)).toContain("Alarm: Turbine trip: isolation valves shut")
    expect(alarms(final)).toContain("Alarm: Steam safety valve open")
    expect(alarms(final).filter((text) => text.startsWith("SCRAM"))).toEqual([])
  }, 120_000)
})

import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: the gland seals lost at 3000 rpm", () => {
  it("outlives the bypass on the relief valves until the condenser pressure trips it", () => {
    const seen = {
      high: null as number | null,
      shutOff: null as number | null,
      relief: null as number | null,
      tripped: null as Snapshot | null,
      peak: 0,
    }
    const { final } = runScenario(SCENARIOS["seals-lost-at-speed"], undefined, (s) => {
      if (s.condenserPressure >= 135) seen.high ??= s.plantTime
      if (s.condenserShutOff) seen.shutOff ??= s.plantTime
      if (s.steamReliefValveOpening > 0) seen.relief ??= s.plantTime
      if (s.plantTime > AT_SPEED && s.turbineTripped) seen.tripped ??= s
      // Still at speed for as long as it is not tripped
      else if (s.plantTime > AT_SPEED) expect(s.rotorSpeed).toBeCloseTo(3000, -1)
      seen.peak = Math.max(seen.peak, s.steamPressure)
    })

    // About 12, 18 and 43 minutes after the seals
    expect(seen.high).toBeGreaterThan(AT_SPEED + 600)
    expect(seen.shutOff).toBeGreaterThan(seen.high as number)
    expect(seen.relief).toBeGreaterThanOrEqual(seen.shutOff as number)
    expect(seen.tripped?.plantTime).toBeGreaterThan((seen.relief as number) + 900)
    expect(seen.tripped?.plantTime).toBeLessThan(AT_SPEED + 3000)
    expect(seen.tripped).toMatchObject({ turbineTripCause: "condenser pressure" })
    expect(seen.tripped?.condenserPressure).toBeCloseTo(254, 0)
    // The relief valves hold the steam, below the safety valves
    expect(seen.peak).toBeGreaterThan(78)
    expect(seen.peak).toBeLessThan(80)
    expect(final.rotorSpeed).toBeLessThan(2000)
    expect(final.scram).toBeNull()
    expect(alarms(final)).toEqual([
      "Alarm: Condenser pressure high",
      "Alarm: Steam relief valve open",
      "Alarm: Turbine trip: condenser pressure",
    ])
  }, 120_000)
})

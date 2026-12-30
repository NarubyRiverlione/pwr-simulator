import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: the overspeed test from 3000 rpm", () => {
  it("ramps on to 3300 rpm, trips and leaves the steam to the bypass", () => {
    let before: Snapshot | undefined
    let tripped: Snapshot | undefined
    let top = 0
    const { final } = runScenario(SCENARIOS["overspeed-test"], undefined, (s) => {
      if (s.plantTime === AT_SPEED) before = s
      if (s.plantTime > AT_SPEED) tripped ??= s.turbineTripped ? s : undefined
      top = Math.max(top, s.rotorSpeed)
    })

    expect(before?.rotorSpeed).toBeCloseTo(3000, 0)
    // 300 rpm at 300 rpm each minute
    expect(tripped?.plantTime).toBeGreaterThan(AT_SPEED + 55)
    expect(tripped?.plantTime).toBeLessThan(AT_SPEED + 70)
    expect(tripped).toMatchObject({ turbineTripCause: "overspeed", turbineSteamFlow: 0 })
    expect(top).toBeGreaterThan(3290)
    expect(top).toBeLessThan(3310)
    expect(final.turbineSpeedSetting).toBeNull()
    expect(final.rotorSpeed).toBeLessThan(2000)
    expect(final.bypassOpening).toBeGreaterThan((before as Snapshot).bypassOpening)
    expect(final.steamPressure).toBeCloseTo((before as Snapshot).steamPressure, 0)
    expect(final.scram).toBeNull()
    expect(alarms(final)).toEqual(["Alarm: Turbine trip: overspeed"])
  }, 120_000)
})

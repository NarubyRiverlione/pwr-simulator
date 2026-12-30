import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: a scram with the turbine at 3000 rpm", () => {
  it("trips the turbine with the scram", () => {
    let tripped: Snapshot | undefined
    let peak = 0
    const { final } = runScenario(SCENARIOS["scram-at-speed"], undefined, (s) => {
      if (s.plantTime > AT_SPEED) tripped ??= s.turbineTripped ? s : undefined
      peak = Math.max(peak, s.steamPressure)
    })

    // Within the first second
    expect(tripped?.plantTime).toBeLessThanOrEqual(AT_SPEED + 1)
    expect(tripped).toMatchObject({ turbineTripCause: "reactor scram", turbineSteamFlow: 0 })
    expect(final).toMatchObject({ turbineTripCause: "reactor scram", turbineSpeedSetting: null })
    // Coasting down: about 1550 rpm ten minutes after the trip
    expect(final.rotorSpeed).toBeLessThan(2000)
    expect(final.scram).toBe("manual")
    expect(peak).toBeLessThan(77)
    expect(alarms(final)).toEqual(["SCRAM: manual", "Alarm: Turbine trip: reactor scram"])
  }, 120_000)
})

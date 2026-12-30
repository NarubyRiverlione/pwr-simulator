import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: the isolation valves shut with the turbine at 3000 rpm", () => {
  it("trips the turbine and leaves the steam to the relief valves", () => {
    let tripped: Snapshot | undefined
    let peak = 0
    const { final } = runScenario(SCENARIOS["isolation-shut-at-speed"], undefined, (s) => {
      if (s.plantTime > AT_SPEED) tripped ??= s.turbineTripped ? s : undefined
      peak = Math.max(peak, s.steamPressure)
    })

    // Within the first second
    expect(tripped?.plantTime).toBeLessThanOrEqual(AT_SPEED + 1)
    expect(tripped).toMatchObject({ turbineTripCause: "isolation valves shut", turbineSteamFlow: 0 })
    expect(final).toMatchObject({ turbineTripCause: "isolation valves shut", turbineSpeedSetting: null })
    // Coasting down: about 1550 rpm ten minutes after the trip
    expect(final.rotorSpeed).toBeLessThan(2000)
    expect(final).toMatchObject({ isolationValveOpening: 0, scram: null })
    expect(final.steamReliefValveOpening).toBeGreaterThan(0)
    expect(peak).toBeLessThan(80)
    expect(alarms(final)).toEqual([
      "Alarm: Turbine trip: isolation valves shut",
      // No steam behind the valves for the glands
      "Alarm: Gland seal lost",
      "Alarm: Steam relief valve open",
    ])
  }, 120_000)
})

/**
 * The lube oil pump off at 3000 rpm and then a trip (ADR 0021): the shaft oil pump holds the pressure until 2700 rpm.
 * The coast-down costs only the lube oil warning. Once the rotor stands, the turning gear has to engage without oil.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)

describe("edge: a coast-down with the lube oil pump off", () => {
  it("warns of the lube oil and nothing else until the rotor stands", () => {
    let warned: Snapshot | undefined
    let turning: Snapshot | undefined
    let rest: Snapshot | undefined
    const { final } = runScenario(SCENARIOS["coast-down-without-oil"], undefined, (s) => {
      if (s.plantTime <= AT_SPEED) return
      warned ??= s.alarms.length > 0 ? s : undefined
      if (s.rotorSpeed > 0) turning = s
      else rest ??= s
    })

    // The shaft oil pump held the pressure down to 2700 rpm
    expect(warned?.rotorSpeed).toBeGreaterThan(2650)
    expect(warned?.rotorSpeed).toBeLessThan(2700)
    expect(turning && alarms(turning)).toEqual(["Alarm: Lube oil pressure low"])
    expect(turning).toMatchObject({ jackingOilPump: false, turningGear: true })
    // About 81 minutes
    expect((rest?.plantTime ?? 0) - AT_SPEED).toBeGreaterThan(75 * 60)
    expect((rest?.plantTime ?? 0) - AT_SPEED).toBeLessThan(90 * 60)
    // At rest the gear trips and the gland steam shuts (ADR 0020), and with it the vacuum goes
    expect(final).toMatchObject({ rotorSpeed: 0, turningGear: false, glandSteam: false })
    expect(alarms(final)).toEqual([
      "Alarm: Lube oil pressure low",
      "Alarm: Gland seal lost",
      "Alarm: Turning gear tripped",
      "Alarm: Condenser pressure high",
      "Alarm: Steam relief valve open",
    ])
  }, 120_000)
})

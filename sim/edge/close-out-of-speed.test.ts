import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { AT_SPEED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: CLOSE of the generator breaker out of speed", () => {
  it("is refused, is cancelled when the speed leaves the band, and closes at 12 o'clock when pressed again", () => {
    let early: Snapshot | undefined
    let waiting: Snapshot | undefined
    let cancelled: Snapshot | undefined
    let again: Snapshot | undefined
    let closedAt: number | undefined
    const { final } = runScenario(SCENARIOS["close-out-of-speed"], undefined, (s) => {
      if (s.plantTime === AT_SPEED + 1) early = s
      if (s.plantTime === AT_SPEED + 21) waiting = s
      if (s.plantTime === AT_SPEED + 35) cancelled = s
      if (s.plantTime === AT_SPEED + 51) again = s
      if (s.breakerClosed) closedAt ??= s.plantTime
    })

    expect(early?.status).toContain("Breaker close refused: turbine not at 3001 to 3003 rpm")
    expect(early).toMatchObject({ closeWaiting: false, breakerClosed: false })
    expect(waiting).toMatchObject({ closeWaiting: true, breakerClosed: false })
    expect(cancelled).toMatchObject({ closeWaiting: false, breakerClosed: false })
    expect(cancelled?.synchronisingRefusal).toBe("Breaker close cancelled: turbine not at 3001 to 3003 rpm")
    expect(again).toMatchObject({ closeWaiting: true, breakerClosed: false })
    // At 2 rpm of slip a turn of the synchroscope takes 30 s
    expect(closedAt).toBeLessThanOrEqual(AT_SPEED + 81)
    expect(final).toMatchObject({ breakerClosed: true, slip: 0, synchroscopePhase: 0, scram: null })
    console.log(closedAt, early?.rotorSpeed, waiting?.synchroscopePhase, again?.synchroscopePhase)
  }, 120_000)
})

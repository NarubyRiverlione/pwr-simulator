import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { COOLING_STOP_EVERY } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { COOLING_LOST_AT, SCENARIOS } from "../scenarios.ts"

const LAST_LOST_AT = COOLING_LOST_AT + 3 * COOLING_STOP_EVERY

describe("edge: the cooling water pumps lost one by one at about 30 %", () => {
  it("raises the condenser pressure step by step, shuts the bypass with the last pump and leaves it to the valves", () => {
    // Just before each pump is stopped
    const steps: Snapshot[] = []
    const seen = { shutEarly: false, reopened: false, relief: false, safetySteps: 0, peak: 0 }
    const { final } = runScenario(SCENARIOS["cooling-water-lost"], undefined, (s) => {
      const since = s.plantTime - COOLING_LOST_AT
      if (since >= 0 && since % COOLING_STOP_EVERY === 0 && s.plantTime <= LAST_LOST_AT) steps.push(s)
      if (s.plantTime <= LAST_LOST_AT) {
        seen.shutEarly ||= s.plantTime > 0 && s.bypassMaxOpening < 100 && s.plantTime > COOLING_LOST_AT
        return
      }
      // Past the 5 s the valve takes to close
      if (s.plantTime > LAST_LOST_AT + 5) seen.reopened ||= s.bypassOpening > 0
      seen.relief ||= s.steamReliefValveOpening > 0
      seen.safetySteps = Math.max(seen.safetySteps, s.steamSafetyValvesOpen)
      seen.peak = Math.max(seen.peak, s.steamPressure)
    })

    expect(steps).toHaveLength(4)
    const [four, three, two, one] = steps.map((s) => s.condenserPressure) as [number, number, number, number]
    // About 25, 29, 37 and 71 mbar of steam at 497 kg/s, with about 6 mbar of air on top; the flow of the run is within a few percent of that
    expect(four).toBeGreaterThan(29)
    expect(four).toBeLessThan(33)
    expect(three).toBeGreaterThan(four + 2)
    expect(two).toBeGreaterThan(three + 5)
    expect(one).toBeGreaterThan(two + 25)
    expect(one).toBeLessThan(80)
    expect(seen.shutEarly).toBe(false)

    expect(seen.reopened).toBe(false)
    expect(final).toMatchObject({ condenserShutOff: true, bypassMaxOpening: 0, bypassOpening: 0 })
    expect(final.status).toContain("BYPASS SHUT OFF: CONDENSER NOT COOLED")
    // 30 % makes more steam than the relief valves take: the first safety valve step helps them
    expect(seen.relief).toBe(true)
    expect(seen.safetySteps).toBeGreaterThanOrEqual(1)
    expect(seen.peak).toBeLessThan(86.1)
    expect(final.scram).toBeNull()

    const came = final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")
    expect(came.map((entry) => entry.text)).toEqual([
      "Alarm: Steam relief valve open",
      "Alarm: Pressurizer pressure high",
      "Alarm: Steam safety valve open",
      // The valves lose more steam than the makeup valve can replace
      "Alarm: Hotwell level low",
    ])
  }, 120_000) // An hour of raising power, replayed, comes first
})

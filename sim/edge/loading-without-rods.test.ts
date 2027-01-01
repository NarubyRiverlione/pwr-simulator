/**
 * Loading without moving the rods (ADR 0022): the reactor follows the steam and the coolant falls while the reference
 * temperature rises, through the warning "Coolant off programme" to the block on rod withdrawal, without a scram.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { LOADED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const warned = ({ alarms }: Snapshot) => alarms.some(({ id }) => id === "off-programme")

describe("edge: loading without moving the rods", () => {
  it("warns of the coolant off its programme and later blocks rod withdrawal, without a scram", () => {
    const seen: Snapshot[] = []
    const { final } = runScenario(SCENARIOS["loading-without-rods"], undefined, (s, second) => {
      seen[second] = s
    })
    const first = seen.find(warned) as Snapshot
    const cold = seen.find((s) => s.coolantAverage < 288) as Snapshot

    // Measured: at 1041 s, 15.8 % turbine load, 2.8 K under the reference
    expect(first.referenceTemperature - first.coolantAverage).toBeGreaterThan(2.8)
    expect(first.referenceTemperature - first.coolantAverage).toBeLessThan(3)
    expect(first.bypassOpening).toBeLessThan(0.5)
    expect(first.turbineLoad).toBeCloseTo(15.8, 0)
    expect(seen.filter((s, i) => warned(s) && !warned(seen[i - 1] as Snapshot))).toHaveLength(1)
    // Measured: about 1113 s, at 22 % turbine load
    expect(cold.plantTime).toBeGreaterThan(first.plantTime)
    expect(cold.turbineLoad).toBeCloseTo(20, -1)

    // The control banks tried once loaded have not moved
    expect(final.rods).toEqual((seen[LOADED] as Snapshot).rods)
    expect(final.status).toContain("WITHDRAWAL BLOCKED: COOLANT BELOW 288 °C")
    // Measured: 280.6 °C against a reference of 296.9 °C, reactor at 32 %
    expect(final.turbineLoad).toBeCloseTo(30, 6)
    expect(final.referenceTemperature).toBeCloseTo(296.9, 1)
    expect(final.coolantAverage).toBeCloseTo(280.6, 0)
    expect(final.power).toBeCloseTo(31.9, 0)
    expect(final.scram).toBeNull()
    expect(warned(final)).toBe(true)
    expect(final.alarms.map(({ id }) => id)).toContain("coolant-cold")
  }, 120_000)
})

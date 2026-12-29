import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: dilution with all rods in", () => {
  it("raises the alarm when the count rate has doubled, long before critical", () => {
    const { final, samples } = runScenario(SCENARIOS["dilution-rods-in"])
    const lit = samples.findIndex(({ alarms }) => alarms.some(({ id }) => id === "count-rate-rising"))

    expect(lit).toBeGreaterThan(0)
    const [first, then] = [samples[0], samples[lit]]
    expect((then?.countRate ?? 0) / (first?.countRate ?? 1)).toBeCloseTo(2, 1)
    expect(then?.reactivity).toBeLessThan(-1500)
    expect(final.scram).toBeNull()
    expect(final.log.filter((e) => e.kind === "alarm").map((e) => e.text)).toEqual([
      "Alarm: Cold shutdown margin low",
      "Alarm: Neutron level rising while shut down",
    ])
  })
})

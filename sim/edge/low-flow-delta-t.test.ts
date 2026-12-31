import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { LIMITS } from "../../src/engine/protection/limits.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: power raised on natural circulation", () => {
  it("warns on delta T and then scrams on it below 10 % power, where the flow scram is off", () => {
    let seconds: Snapshot[] = []
    const { final } = runScenario(SCENARIOS["low-flow-delta-t"], undefined, (snapshot, second) => {
      if (second === 0) seconds = []
      seconds.push(snapshot)
    })

    expect(Math.max(...seconds.map(({ power }) => power))).toBeLessThan(10)
    const scrams = final.log.filter((entry) => entry.kind === "scram")
    expect(scrams.map(({ text }) => text)).toEqual(["SCRAM: overpower delta T"])
    const warning = final.log.find((entry) => entry.text === "Alarm: Delta T high")
    // Measured: the warning after 566 s, the scram after 594 s at 4.5 % power
    expect(warning?.time).toBeCloseTo(566, -1)
    expect(scrams[0]?.time).toBeCloseTo(594, -1)
    expect(warning?.time).toBeLessThan(scrams[0]?.time as number)

    // The first whole second after the scram
    const scrammed = seconds.find((snapshot) => snapshot.scram !== null) as Snapshot
    expect(scrammed.flow).toBeCloseTo(4, 0)
    expect(scrammed.power).toBeLessThan(6)
    expect(scrammed.deltaT).toBeGreaterThan(LIMITS.deltaTAlarm.at)
    expect(final.scram).toBe("overpower delta T")
    expect(Object.values(final.rods).flat()).toEqual(Array(15).fill(0))
  }, 120_000)
})

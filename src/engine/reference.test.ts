import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import { COOLANT_PROGRAMME, referenceTemperature } from "./reference.ts"

describe("the reference temperature", () => {
  it.each([
    [0, 291.7],
    [30, 296.89],
    [100, 309],
  ])("at %d %% turbine load is %d °C", (load, celsius) => {
    expect(referenceTemperature(load)).toBeCloseTo(celsius, 6)
  })

  it("comes with the programme, the band and the block on rod withdrawal", () => {
    expect(COOLANT_PROGRAMME).toEqual({ atNoLoad: 291.7, atFullLoad: 309, band: 2.8, withdrawalBlock: 288 })
  })

  it("is in the snapshot, and reads its no load value with the rotor at rest", () => {
    const snapshot = createEngine("power-10").snapshot()

    expect(snapshot.referenceTemperature).toBe(291.7)
    expect(snapshot.coolantProgramme).toEqual(COOLANT_PROGRAMME)
  })
})

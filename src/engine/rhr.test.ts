import { describe, expect, it } from "vitest"
import { PRESETS } from "./presets.ts"
import { createPrimaryLoop } from "./primary.ts"

// Cold shutdown, but with residual heat removal out and the coolant this warm
const warm = (temperature: number) =>
  createPrimaryLoop({
    ...PRESETS["cold-shutdown"],
    coolantAverage: temperature,
    hotLeg: temperature,
    coldLeg: temperature,
    fuel: temperature,
    residualHeatRemoval: false,
  })

describe("residual heat removal and the coolant temperature", () => {
  it("is refused at 177 °C, with the lamp lit and the reason", () => {
    const loop = warm(177)
    expect(loop.readout().residualHeatRemovalBlocked).toBe(true)
    expect(loop.switchResidualHeatRemoval(true)).toBe(
      "Residual heat removal refused: coolant not below 177 °C",
    )
    expect(loop.readout().residualHeatRemoval).toBe(false)
  })

  it("can be switched on just below 177 °C", () => {
    const loop = warm(176.9)
    expect(loop.readout().residualHeatRemovalBlocked).toBe(false)
    expect(loop.switchResidualHeatRemoval(true)).toBeNull()
    expect(loop.readout().residualHeatRemoval).toBe(true)
  })
})

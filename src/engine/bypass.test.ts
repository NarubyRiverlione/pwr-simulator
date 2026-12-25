import { describe, expect, it } from "vitest"
import { BYPASS_RATED_FLOW, BYPASS_SETPOINT, bypassFlow, createBypass } from "./bypass.ts"

type Bypass = ReturnType<typeof createBypass>

function hold(bypass: Bypass, pressure: number, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 10); i++) bypass.step(pressure, 0.1)
  return bypass.opening()
}

describe("bypass flow", () => {
  it("is the opening times 760 kg/s, in proportion to the absolute steam pressure", () => {
    expect(BYPASS_RATED_FLOW).toBe(760)
    expect(bypassFlow(1, 76.3)).toBe(760)
    expect(bypassFlow(0.5, 76.3)).toBe(380)
    expect(bypassFlow(1, 38.15)).toBeCloseTo(380, 9)
    expect(bypassFlow(0.25, 10)).toBeCloseTo((0.25 * 760 * 10) / 76.3, 9)
    expect(bypassFlow(0, 100)).toBe(0)
  })
})

describe("bypass controller", () => {
  it("starts balanced: its opening stays while the pressure is at the setpoint", () => {
    const bypass = createBypass(0.4)
    expect(bypass.setpoint()).toBe(76.3)
    expect(hold(bypass, BYPASS_SETPOINT, 600)).toBeCloseTo(0.4, 12)
  })

  it("opens 14.5 % per bar, and as much again over 180 s", () => {
    const bypass = createBypass(0.3)
    // Proportional part, plus a trace of integral while the valve travels
    expect(hold(bypass, BYPASS_SETPOINT + 1, 1)).toBeCloseTo(0.3 + 0.145, 2)
    expect(hold(bypass, BYPASS_SETPOINT + 1, 179)).toBeCloseTo(0.3 + 2 * 0.145, 3)
  })

  it("takes 5 s for its full travel, both ways", () => {
    const bypass = createBypass(0)
    expect(hold(bypass, BYPASS_SETPOINT + 20, 2.5)).toBeCloseTo(0.5, 9)
    expect(hold(bypass, BYPASS_SETPOINT + 20, 2.4)).toBeLessThan(1)
    expect(hold(bypass, BYPASS_SETPOINT + 20, 0.1)).toBeCloseTo(1, 9)
    expect(hold(bypass, BYPASS_SETPOINT - 20, 2.5)).toBeCloseTo(0.5, 9)
    expect(hold(bypass, BYPASS_SETPOINT - 20, 2.5)).toBeCloseTo(0, 9)
  })

  it("does not wind up while the valve is shut", () => {
    const bypass = createBypass(0)
    expect(hold(bypass, 10, 3600)).toBe(0)
    // Shut up to the setpoint, and open at once above it
    expect(hold(bypass, BYPASS_SETPOINT - 0.01, 60)).toBe(0)
    expect(hold(bypass, BYPASS_SETPOINT + 1, 1)).toBeCloseTo(0.145, 2)
  })

  it("does not wind up while the valve is fully open", () => {
    const bypass = createBypass(1)
    expect(hold(bypass, 100, 3600)).toBe(1)
    // A bar under the setpoint it closes by the proportional part at once
    expect(hold(bypass, BYPASS_SETPOINT - 1, 1)).toBeCloseTo(1 - 0.145, 2)
  })
})

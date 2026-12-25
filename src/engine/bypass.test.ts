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

describe("bypass switch to automatic", () => {
  // Shut or set by hand, then switched over at a pressure far from the setpoint
  const fromManual = (percent: number, pressure: number) => {
    const bypass = createBypass(0.2)
    bypass.setMode("manual", BYPASS_SETPOINT)
    bypass.setOpening(percent)
    hold(bypass, pressure, 10)
    bypass.setMode("automatic", pressure)
    return bypass
  }

  it.each([
    [0, 81],
    [50, 40],
    [100, 40],
    [0, 40],
    [100, 81],
    [50, 81],
    [50, 77],
    [50, 75],
  ])("does not move a valve at %i %% open and %f bar", (percent, pressure) => {
    const bypass = fromManual(percent, pressure)
    expect(bypass.opening()).toBeCloseTo(percent / 100, 9)
    bypass.step(pressure, 0.1)
    expect(bypass.opening()).toBeCloseTo(percent / 100, 9)
  })

  it("then moves a half open valve shut at 40 bar, and a shut one open at 81 bar", () => {
    const below = fromManual(50, 40)
    expect(hold(below, 40, 5)).toBeLessThan(0.45)
    expect(hold(below, 40, 60)).toBe(0)
    // Nothing of the switch is left: it opens again from the setpoint as it always does
    expect(hold(below, BYPASS_SETPOINT - 0.01, 60)).toBe(0)
    expect(hold(below, BYPASS_SETPOINT + 1, 1)).toBeCloseTo(0.145, 2)

    const above = fromManual(0, 81)
    expect(hold(above, 81, 60)).toBeGreaterThan(0.1)
    expect(hold(above, 81, 600)).toBe(1)
    // Below the setpoint it closes again, by what the controller has integrated since
    expect(hold(above, BYPASS_SETPOINT - 1, 5)).toBeLessThan(0.25)
  })

  it("leaves nothing of the switch once the setpoint is changed", () => {
    const bypass = fromManual(50, 40)
    bypass.setSetpoint(40)
    // At the new setpoint the controller holds the opening the valve has
    expect(hold(bypass, 40, 60)).toBeCloseTo(0.5, 9)
    expect(hold(bypass, 39, 1)).toBeCloseTo(0.5 - 0.145, 2)
  })

  it("keeps the opening of a valve in the middle of its travel, to manual and back", () => {
    const bypass = createBypass(0)
    hold(bypass, BYPASS_SETPOINT + 20, 2)
    expect(bypass.opening()).toBeCloseTo(0.4, 9)
    bypass.setMode("manual", BYPASS_SETPOINT + 20)
    expect(bypass.demand()).toBe(bypass.opening())
    expect(hold(bypass, BYPASS_SETPOINT + 20, 60)).toBeCloseTo(0.4, 9)
    bypass.setMode("automatic", BYPASS_SETPOINT + 20)
    expect(bypass.demand()).toBeNull()
    expect(bypass.setpoint()).toBe(BYPASS_SETPOINT)
    bypass.step(BYPASS_SETPOINT + 20, 0.1)
    expect(bypass.opening()).toBeCloseTo(0.4, 9)
  })
})

describe("bypass by hand", () => {
  const made = () => {
    const log: string[] = []
    const bypass = createBypass(0, (text) => log.push(text))
    return { bypass, log }
  }

  it("takes 5 s of travel to the opening asked for, whatever the pressure", () => {
    const { bypass } = made()
    bypass.setMode("manual", 40)
    expect(bypass.setOpening(100)).toBeNull()
    expect(hold(bypass, 40, 2.5)).toBeCloseTo(0.5, 9)
    expect(hold(bypass, 90, 2.5)).toBeCloseTo(1, 9)
  })

  it.each([4.9, 76.4, Number.NaN, Number.POSITIVE_INFINITY])("refuses a setpoint of %f bar", (bar) => {
    const { bypass, log } = made()
    expect(bypass.setSetpoint(bar)).toBe("Bypass setpoint refused: not from 5 to 76.3 bar")
    expect(bypass.setpoint()).toBe(76.3)
    expect(log).toEqual([])
  })

  it.each([-1, 100.1, Number.NaN])("refuses an opening of %f %%", (percent) => {
    const { bypass, log } = made()
    bypass.setMode("manual", BYPASS_SETPOINT)
    expect(bypass.setOpening(percent)).toBe("Bypass opening refused: not from 0 to 100 %")
    expect(bypass.demand()).toBe(0)
    expect(log).toEqual(["Bypass valve manual"])
  })

  it("refuses an opening in automatic", () => {
    const { bypass } = made()
    expect(bypass.setOpening(50)).toBe("Bypass opening refused: the valve is in automatic")
    expect(hold(bypass, BYPASS_SETPOINT, 10)).toBe(0)
  })

  it("takes both ends of its ranges", () => {
    const { bypass } = made()
    expect(bypass.setSetpoint(5)).toBeNull()
    expect(bypass.setSetpoint(76.3)).toBeNull()
    bypass.setMode("manual", BYPASS_SETPOINT)
    expect(bypass.setOpening(100)).toBeNull()
    expect(bypass.setOpening(0)).toBeNull()
  })

  it("logs a held turn once, with the value where it ended", () => {
    const { bypass, log } = made()
    for (const bar of [76, 70, 60.5]) bypass.setSetpoint(bar, true)
    expect(log).toEqual([])
    bypass.release()
    bypass.release()
    expect(log).toEqual(["Bypass setpoint 60.5 bar"])
  })

  it("ends a held turn at a switch of mode, and leaves out one that came back", () => {
    const { bypass, log } = made()
    bypass.setSetpoint(60, true)
    bypass.setMode("manual", BYPASS_SETPOINT)
    bypass.setOpening(30, true)
    bypass.setOpening(0, true)
    bypass.release()
    bypass.setOpening(20, true)
    bypass.setMode("manual", BYPASS_SETPOINT)
    bypass.setMode("automatic", BYPASS_SETPOINT)
    bypass.setSetpoint(60)
    expect(log).toEqual([
      "Bypass setpoint 60.0 bar",
      "Bypass valve manual",
      "Bypass opening set to 20 %",
      "Bypass valve automatic",
    ])
  })
})

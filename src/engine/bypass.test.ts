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

describe("condenser shut-off on the pressure", () => {
  it("shuts from 169 mbar and lets go below 150 mbar, as after a loss of cooling water", () => {
    const bypass = createBypass(0.4)
    const at = (pressure: number) => {
      bypass.senseCondenser(true, pressure)
      return bypass.condenserCause()
    }
    expect(at(168.9)).toBeNull()
    expect(at(169)).toBe("vacuum")
    expect(bypass.maxOpening()).toBe(0)
    expect(at(150)).toBe("vacuum")
    expect(at(149.9)).toBeNull()
    expect(bypass.maxOpening()).toBe(1)
    expect(at(160)).toBeNull()
  })

  it("names the cooling water before the vacuum", () => {
    const bypass = createBypass(0.4)
    bypass.senseCondenser(false, 1000)
    expect(bypass.condenserCause()).toBe("cooling water")
  })

  it("leaves the opening by hand at 0 once the vacuum is back", () => {
    const bypass = createBypass(0.4)
    bypass.setMode("manual", BYPASS_SETPOINT)
    bypass.senseCondenser(true, 200)
    bypass.senseCondenser(true, 100)
    expect(bypass.demand()).toBe(0)
    expect(hold(bypass, BYPASS_SETPOINT, 60)).toBe(0)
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

  it("takes the integral back to the most it may open once the valve is at the top", () => {
    const bypass = fromManual(100, 70)
    // Above the setpoint and fully open already: what the switch left above 1 is over
    expect(hold(bypass, BYPASS_SETPOINT + 1, 1)).toBe(1)
    expect(hold(bypass, BYPASS_SETPOINT - 1, 5)).toBeCloseTo(1 - 0.145, 2)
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

describe("bypass low temperature shut-off", () => {
  const made = (start = 0.6) => {
    const log: string[] = []
    const bypass = createBypass(start, (text) => log.push(text))
    bypass.sense(291.7)
    return { bypass, log }
  }
  const manual = (percent: number) => {
    const { bypass, log } = made()
    bypass.setMode("manual", BYPASS_SETPOINT)
    bypass.setOpening(percent)
    hold(bypass, BYPASS_SETPOINT, 10)
    return { bypass, log }
  }

  it.each(["automatic", "manual"] as const)(
    "shuts below 289.4 °C in %s, over the travel of the valve and not at once",
    (mode) => {
      const { bypass } = made()
      bypass.setMode(mode, BYPASS_SETPOINT)
      bypass.sense(289.4)
      expect(bypass.maxOpening()).toBe(1)
      expect(hold(bypass, BYPASS_SETPOINT, 1)).toBeCloseTo(0.6, 9)
      bypass.sense(289.39)
      expect(bypass.maxOpening()).toBe(0)
      expect(hold(bypass, BYPASS_SETPOINT + 3, 1)).toBeCloseTo(0.4, 9)
      expect(hold(bypass, BYPASS_SETPOINT + 3, 2)).toBeCloseTo(0, 9)
    },
  )

  it("opens again in automatic from 290.4 °C, and keeps its state in between", () => {
    const { bypass } = made()
    bypass.sense(289)
    hold(bypass, BYPASS_SETPOINT + 1, 10)
    bypass.sense(290.39)
    expect(hold(bypass, BYPASS_SETPOINT + 1, 10)).toBe(0)
    bypass.sense(290.4)
    expect(hold(bypass, BYPASS_SETPOINT + 1, 1)).toBeCloseTo(0.145, 2)
    bypass.sense(289.4)
    expect(bypass.maxOpening()).toBe(1)
  })

  it("does not wind up while shut off, and then takes over at the setpoint", () => {
    const { bypass } = made()
    bypass.sense(280)
    expect(hold(bypass, BYPASS_SETPOINT + 4, 3600)).toBe(0)
    bypass.sense(291)
    expect(hold(bypass, BYPASS_SETPOINT - 0.01, 60)).toBe(0)
    expect(hold(bypass, BYPASS_SETPOINT + 1, 1)).toBeCloseTo(0.145, 2)
  })

  it("leaves a valve in manual shut until the operator opens it", () => {
    const { bypass } = manual(60)
    bypass.sense(289)
    expect(bypass.demand()).toBe(0)
    expect(bypass.setOpening(20)).toBe("Bypass opening refused: shut off, coolant cold")
    bypass.sense(290)
    expect(bypass.setOpening(20)).toBe("Bypass opening refused: shut off, coolant cold")
    expect(bypass.demand()).toBe(0)
    bypass.sense(295)
    expect(hold(bypass, BYPASS_SETPOINT, 600)).toBe(0)
    expect(bypass.setOpening(20)).toBeNull()
    expect(hold(bypass, BYPASS_SETPOINT, 5)).toBeCloseTo(0.2, 9)
  })

  it("asks for no opening after a switch to manual while shut off", () => {
    const { bypass } = made()
    bypass.sense(289)
    bypass.setMode("manual", BYPASS_SETPOINT)
    expect(bypass.demand()).toBe(0)
  })

  it("has an override that allows a quarter below 289.4 °C and all of it from there", () => {
    const { bypass, log } = made(0)
    bypass.switchOverride(true)
    bypass.switchOverride(true)
    expect(bypass.override()).toBe(true)
    expect(bypass.maxOpening()).toBe(1)
    bypass.sense(289.39)
    expect(bypass.maxOpening()).toBe(0.25)
    expect(hold(bypass, BYPASS_SETPOINT + 20, 60)).toBeCloseTo(0.25, 9)
    bypass.sense(289.4)
    expect(bypass.maxOpening()).toBe(1)
    bypass.sense(100)
    bypass.switchOverride(false)
    expect(bypass.maxOpening()).toBe(0)
    bypass.switchOverride(true)
    expect(bypass.maxOpening()).toBe(0.25)
    expect(log).toEqual(["Bypass override on", "Bypass override off", "Bypass override on"])
  })

  it("does not pass a quarter by hand, and does not spring open once warm", () => {
    const { bypass, log } = manual(60)
    bypass.switchOverride(true)
    bypass.sense(200)
    expect(bypass.demand()).toBe(0.25)
    expect(bypass.setOpening(80)).toBeNull()
    expect(hold(bypass, 40, 10)).toBeCloseTo(0.25, 9)
    expect(log[log.length - 1]).toBe("Bypass override on")
    bypass.sense(295)
    expect(hold(bypass, BYPASS_SETPOINT, 60)).toBeCloseTo(0.25, 9)
  })

  it("does not wind up at the quarter, and closes at once when the pressure falls", () => {
    const { bypass } = made(0)
    bypass.switchOverride(true)
    bypass.sense(200)
    expect(hold(bypass, BYPASS_SETPOINT + 10, 3600)).toBeCloseTo(0.25, 9)
    expect(hold(bypass, BYPASS_SETPOINT - 1, 1)).toBeLessThan(0.25 - 0.14)
  })

  it("takes from the integral what a limit that comes on leaves no room for", () => {
    const { bypass } = made(0.6)
    bypass.switchOverride(true)
    bypass.sense(200)
    // The integral was 0.6, and a bar under the setpoint closes from the quarter, not from there
    expect(hold(bypass, BYPASS_SETPOINT - 1, 3)).toBeCloseTo(0.25 - 0.145, 2)
  })
})

describe("bypass on the coolant temperature", () => {
  // Takes K of difference, and steps the valve for these seconds
  const at = (bypass: Bypass, difference: number, seconds: number, tripped = true, isolated = false) => {
    for (let i = 0; i < Math.round(seconds * 10); i++) {
      bypass.senseDifference(difference, tripped)
      bypass.step(BYPASS_SETPOINT, 0.1, isolated)
    }
    return bypass.opening()
  }
  const onTemperature = (opening = 0) => {
    const record: string[] = []
    const bypass = createBypass(opening, (text) => record.push(text))
    bypass.setSignal("temperature", BYPASS_SETPOINT)
    return { bypass, record }
  }

  it("starts on pressure, where the temperature does nothing", () => {
    const bypass = createBypass(0.4)
    expect(bypass.signal()).toBe("pressure")
    expect(at(bypass, 20, 60)).toBeCloseTo(0.4, 9)
  })

  it("follows the temperature alone, whatever the pressure, and records the switch once", () => {
    const { bypass, record } = onTemperature(0.4)
    bypass.setSignal("temperature", BYPASS_SETPOINT)
    expect(record).toEqual(["Bypass valve on temperature"])
    bypass.senseDifference(5, true)
    expect(hold(bypass, 20, 10)).toBeCloseTo(0.16, 9)
    expect(hold(bypass, 90, 10)).toBeCloseTo(0.16, 9)
  })

  it("moves at the speed of the valve, 5 s for its full travel", () => {
    const { bypass } = onTemperature()
    expect(at(bypass, 16, 1)).toBeCloseTo(0.2, 9)
    expect(at(bypass, 16, 4)).toBeCloseTo(1, 9)
    expect(at(bypass, 0, 2.5)).toBeCloseTo(0.5, 9)
  })

  it("goes back to pressure without a jump", () => {
    const { bypass } = onTemperature()
    at(bypass, 10, 10)
    expect(bypass.opening()).toBe(0.5)
    bypass.setSignal("pressure", 70)
    bypass.step(70, 0.1)
    expect(bypass.opening()).toBeCloseTo(0.5, 3)
  })

  it("keeps its opening to manual, and goes from there to what the temperature asks", () => {
    const { bypass } = onTemperature()
    at(bypass, 10, 10)
    bypass.setMode("manual", BYPASS_SETPOINT)
    expect(at(bypass, 1, 10)).toBe(0.5)
    bypass.setMode("automatic", BYPASS_SETPOINT)
    expect(at(bypass, 1, 10)).toBeCloseTo(0.032, 9)
  })

  it("forgets a trip while it does not work on the temperature", () => {
    const { bypass } = onTemperature()
    at(bypass, 8, 10)
    bypass.setMode("manual", BYPASS_SETPOINT)
    at(bypass, 7, 1)
    bypass.setMode("automatic", BYPASS_SETPOINT)
    expect(at(bypass, 7, 10)).toBeCloseTo(0.224, 9)
  })

  it("is held shut by a cold coolant, and to a quarter with the override", () => {
    const { bypass } = onTemperature()
    bypass.sense(280)
    expect(at(bypass, 16, 10)).toBe(0)
    bypass.switchOverride(true)
    expect(at(bypass, 16, 10)).toBe(0.25)
  })

  it("is held shut without cooling water, override or not", () => {
    const { bypass } = onTemperature()
    bypass.switchOverride(true)
    bypass.senseCondenser(false, 50)
    expect(at(bypass, 16, 10)).toBe(0)
  })

  it("holds its opening behind shut isolation valves", () => {
    const { bypass } = onTemperature()
    at(bypass, 10, 10)
    expect(at(bypass, 0, 10, true, true)).toBe(0.5)
  })
})

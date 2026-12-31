import { describe, expect, it } from "vitest"
import { createTemperatureControl, LOAD_REJECTION, TURBINE_TRIPPED } from "./temperatureControl.ts"

const asked = (difference: number, tripped: boolean) => createTemperatureControl().asked(difference, tripped)

describe("bypass on the coolant temperature, turbine not tripped", () => {
  it("has the settings of a load rejection", () => {
    expect(LOAD_REJECTION).toEqual({ deadBand: 2.8, gain: 0.068, tripsAt: [5.9, 9.1] })
  })

  it("is shut within a dead band of 2.8 K, and below the reference temperature", () => {
    for (const difference of [-20, 0, 2.8]) expect(asked(difference, false)).toBe(0)
  })

  it("opens 6.8 % per K past the dead band", () => {
    expect(asked(3.8, false)).toBeCloseTo(0.068, 9)
    expect(asked(5.8, false)).toBeCloseTo(0.204, 9)
  })

  it("trips half open at 5.9 K and all of it at 9.1 K", () => {
    expect(asked(5.9, false)).toBe(0.5)
    expect(asked(9, false)).toBe(0.5)
    expect(asked(9.1, false)).toBe(1)
  })
})

describe("bypass on the coolant temperature, turbine tripped", () => {
  it("has the settings of a turbine trip", () => {
    expect(TURBINE_TRIPPED).toEqual({ deadBand: 0, gain: 0.032, tripsAt: [7.7, 15.4] })
  })

  it("opens 3.2 % per K without a dead band", () => {
    expect(asked(-1, true)).toBe(0)
    expect(asked(1, true)).toBeCloseTo(0.032, 9)
    expect(asked(7.6, true)).toBeCloseTo(0.2432, 9)
  })

  it("trips half open at 7.7 K and all of it at 15.4 K", () => {
    expect(asked(7.7, true)).toBe(0.5)
    expect(asked(15.3, true)).toBe(0.5)
    expect(asked(15.4, true)).toBe(1)
  })
})

describe("a trip-open point", () => {
  it("lets go only 1 K below the point, so that the valve does not flicker there", () => {
    const control = createTemperatureControl()
    const openings = [7.7, 7.69, 7.7, 7.69, 6.71].map((difference) => control.asked(difference, true))
    expect(openings).toEqual([0.5, 0.5, 0.5, 0.5, 0.5])
    expect(control.asked(6.7, true)).toBeCloseTo(0.2144, 9)
    expect(control.asked(7.6, true)).toBeCloseTo(0.2432, 9)
  })

  it("falls from all open to half before it lets go of that", () => {
    const control = createTemperatureControl()
    expect(control.asked(16, true)).toBe(1)
    expect(control.asked(14.5, true)).toBe(1)
    expect(control.asked(14.4, true)).toBe(0.5)
  })

  it("does not carry a trip over to the other settings, or past a reset", () => {
    const control = createTemperatureControl()
    control.asked(16, true)
    expect(control.asked(5.5, false)).toBeCloseTo(0.1836, 9)
    control.asked(6, false)
    control.reset()
    expect(control.asked(5.5, false)).toBeCloseTo(0.1836, 9)
  })

  it("leaves the proportional opening where that asks for more than half", () => {
    const control = createTemperatureControl()
    control.asked(12, false)
    expect(control.asked(10.6, false)).toBe(1)
  })
})

import { describe, expect, it } from "vitest"
import { createRotor, rotorLossesAt } from "./rotor.ts"
import { createSpeedControl, turbineValveFlow } from "./speedControl.ts"
import type { TurbineInlet } from "./speedControl.ts"

const STEP = 0.1
const at = (pressure: number, changes: Partial<TurbineInlet> = {}): TurbineInlet => ({
  pressure,
  condenserPressure: 40,
  isolation: 1,
  ...changes,
})

// The control on its own rotor, without the plant
function turbine(from = 5) {
  const rotor = createRotor(from)
  const control = createSpeedControl(rotor.speed)
  control.reset()
  const run = (seconds: number, inlet: TurbineInlet, each: (speed: number) => void = () => undefined) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      control.step(STEP, inlet)
      rotor.run(STEP, control.power())
      each(rotor.speed())
    }
  }
  return { rotor, control, run }
}

describe("the turbine valve", () => {
  it("passes its opening of 1743 kg/s × pressure / 70 bar", () => {
    expect(turbineValveFlow(1, 70)).toBe(1743)
    expect(turbineValveFlow(0.01, 35)).toBeCloseTo(8.715)
    expect(turbineValveFlow(0, 70)).toBe(0)
  })

  it("passes nothing with the isolation valves shut, however far it opens", () => {
    const { rotor, control, run } = turbine()
    control.choose(500)
    run(60, at(76.3, { isolation: 0 }))
    // Further than the 0.2 % that the ramp takes at 300 rpm with steam
    expect(control.readout().turbineValveOpening).toBeGreaterThan(0.5)
    expect(control.readout().turbineSteamFlow).toBe(0)
    expect(rotor.speed()).toBeLessThan(5)
    // Opened again, the steam brings it to the speed without passing it
    let top = 0
    run(300, at(76.3), (speed) => {
      top = Math.max(top, speed)
    })
    expect(top).toBeLessThan(501)
    expect(rotor.speed()).toBeCloseTo(500, 0)
  })

  it.each([0, 0.01, 0.04])("passes nothing from %f bar, below what the condenser holds", (pressure) => {
    const { control, run } = turbine()
    control.choose(500)
    run(10, at(pressure))
    expect(control.readout().turbineSteamFlow).toBe(0)
    expect(control.power()).toBe(0)
  })
})

describe.each([10, 30, 50, 76.3, 86])("the speed control at %f bar of steam", (pressure) => {
  it("runs up to 3000 rpm in 10 minutes at 300 rpm each minute, and holds it without hunting", () => {
    const { rotor, control, run } = turbine()
    control.choose(3000)
    let top = 0
    const see = (speed: number) => {
      top = Math.max(top, speed)
    }
    run(120, at(pressure), see)
    expect(rotor.speed()).toBeCloseTo(605, 0)
    run(475, at(pressure), see)
    expect(rotor.speed()).toBeLessThan(2990)
    run(5, at(pressure), see)
    expect(rotor.speed()).toBeGreaterThan(2995)
    run(60, at(pressure), see)
    // Held: the valve stands still and the speed with it
    const openings = new Set<string>()
    run(600, at(pressure), (speed) => {
      see(speed)
      openings.add(control.readout().turbineValveOpening.toFixed(3))
      expect(Math.abs(speed - 3000)).toBeLessThan(0.1)
    })
    expect(openings.size).toBe(1)
    expect(top).toBeLessThan(3000.1)
  })
})

describe("the speed control", () => {
  it("takes about 22 kg/s and 1.1 % of opening to hold 3000 rpm", () => {
    const { control, run } = turbine(3000)
    control.choose(3000)
    run(60, at(76.3))
    const { turbineSteamFlow, turbineValveOpening } = control.readout()
    expect(control.power()).toBeCloseTo(rotorLossesAt(3000), 1)
    expect(turbineSteamFlow).toBeGreaterThan(20)
    expect(turbineSteamFlow).toBeLessThan(23)
    expect(turbineValveOpening.toFixed(1)).toBe("1.1")
  })

  it("goes to any speed in any order, down as well, without passing it", () => {
    const { rotor, control, run } = turbine()
    for (const [speed, seconds] of [
      [1500, 320],
      [3000, 320],
      [500, 2400],
      [1500, 220],
    ] as const) {
      control.choose(speed)
      const from = rotor.speed()
      let low = from
      let high = from
      run(seconds, at(60), (now) => {
        low = Math.min(low, now)
        high = Math.max(high, now)
      })
      expect(rotor.speed()).toBeCloseTo(speed, 0)
      expect(low).toBeGreaterThan(Math.min(from, speed) - 0.5)
      expect(high).toBeLessThan(Math.max(from, speed) + 0.5)
    }
  })

  it("shuts the valve and clears the speed at once on a trip", () => {
    const { control, run } = turbine()
    control.choose(1500)
    run(30, at(76.3))
    expect(control.trip()).toBeNull()
    expect(control.readout()).toEqual({
      turbineTripped: true,
      turbineTripCause: "by hand",
      turbineSpeedSetting: null,
      turbineSpeedTrim: 0,
      turbineValveOpening: 0,
      turbineSteamFlow: 0,
    })
    expect(control.power()).toBe(0)
    expect(control.choose(500)).toBe("Turbine speed refused: turbine tripped")
  })

  it("logs each change once", () => {
    const log: string[] = []
    const control = createSpeedControl(
      () => 5,
      (text) => log.push(text),
    )
    expect(control.trip()).toBeNull()
    expect(control.reset()).toBeNull()
    expect(control.reset()).toBeNull()
    expect(control.choose(500)).toBeNull()
    expect(control.choose(500)).toBeNull()
    control.trip()
    expect(log).toEqual(["Turbine reset", "Turbine speed set to 500 rpm", "Turbine tripped by hand"])
  })

  it("refuses a speed it does not have", () => {
    const { control } = turbine()
    expect(control.choose(1000 as 500)).toBe("No turbine speed 1000")
  })

  it.each([0, 4.9])("does not reset with the rotor at %f rpm", (speed) => {
    const control = createSpeedControl(() => speed)
    expect(control.reset()).toBe("Turbine reset refused: rotor not on turning gear")
    expect(control.readout().turbineTripped).toBe(true)
  })
})

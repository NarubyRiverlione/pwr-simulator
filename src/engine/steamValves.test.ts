import { describe, expect, it } from "vitest"
import { tabledFeedwaterEnthalpy } from "./feedwater.ts"
import { createSteamGenerator } from "./steamGenerator.ts"
import { createSteamValves, STEAM_PRESSURE_ZONES } from "./steamValves.ts"

const RELIEF = 4 * 74.9
// Rated kg/s of each step, and the bar at which it is rated: 3 % above its setting in psig
const STEPS = [
  [405, 85.166],
  [416, 86.019],
  [427, 86.943],
  [441, 87.795],
  [454, 88.647],
] as const
const at = (pressure: number) => {
  const valves = createSteamValves()
  const flow = valves.step(pressure)
  return { flow, ...valves.readout() }
}

describe("steam relief valves", () => {
  it.each([
    [76.3, 0],
    [78.6, 0],
    [79.1, 25],
    [79.6, 50],
    [80.6, 100],
    [82, 100],
  ])("at %d bar are %d %% open and pass in proportion to the pressure", (pressure, percent) => {
    const { flow, steamReliefValveOpening, steamSafetyValvesOpen } = at(pressure)
    expect(steamReliefValveOpening).toBeCloseTo(percent, 9)
    expect(steamSafetyValvesOpen).toBe(0)
    expect(flow).toBeCloseTo((percent / 100) * RELIEF * (pressure / 76.3), 9)
  })
})

const openByHand = () => {
  const valves = createSteamValves()
  valves.setMode("manual", 1)
  valves.setOpening(100)
  return valves
}

describe("steam relief valves at the atmosphere", () => {
  it.each([0.12, 1, 1.013, 1.01325])("pass nothing at %d bar, open as they are", (pressure) => {
    const valves = openByHand()
    expect(valves.step(pressure)).toBe(0)
    expect(valves.readout().steamReliefValveOpening).toBe(100)
  })

  it("fade in over the first 0.001 bar above it", () => {
    const flow = openByHand().step(1.01375)
    expect(flow).toBeCloseTo(0.5 * RELIEF * (1.01375 / 76.3), 9)
  })

  it.each([1.01425, 2, 10])("pass in proportion to the absolute pressure at %d bar", (pressure) => {
    expect(openByHand().step(pressure)).toBeCloseTo(RELIEF * (pressure / 76.3), 9)
  })

  // Starts just above the atmosphere, at 101 °C, without heat and with the MW of pumps and decay heat
  it.each([0, 2, 8])("cool the steam generators down to it and hold it there with %d MW arriving", (heat) => {
    // At rest at the load of the steam that the heat boils off
    const generator = createSteamGenerator(101, (heat * 1000) / 2550)
    const valves = openByHand()
    // Set by hand to what the heat boils off, from feedwater at its coldest
    const boiled = (heat * 1000) / 2550
    const feed = { flow: boiled, enthalpy: tabledFeedwaterEnthalpy(30) }
    const step = () => generator.step(heat, valves.step(generator.pressure()), 0.1, feed)
    expect(generator.pressure()).toBeGreaterThan(1.04)
    for (let i = 0; i < 36_000; i++) step()
    const seen = Array.from({ length: 6000 }, () => {
      step()
      return { pressure: generator.pressure(), ...generator.readout() }
    })
    const spread = (values: number[]) => Math.max(...values) - Math.min(...values)
    const pressures = seen.map(({ pressure }) => pressure)
    // The board shows 0.1 bar
    // Without heat nothing flows, and it settles at about the atmosphere
    expect(Math.min(...pressures)).toBeGreaterThan(heat === 0 ? 1.012 : 1.013)
    expect(Math.max(...pressures)).toBeLessThan(1.015)
    // The board shows whole kg/s
    expect(spread(seen.map(({ steamFlow }) => steamFlow))).toBeLessThan(0.01)
    expect(spread(seen.map(({ feedwaterFlow }) => feedwaterFlow))).toBeLessThan(0.01)
    // What the heat boils off, from feedwater at its coldest
    expect(seen[seen.length - 1]?.steamFlow).toBeCloseTo((heat * 1000) / 2550, 1)
    expect(valves.readout().steamReliefValveOpening).toBe(100)
  })
})

describe("steam safety valves", () => {
  it.each([
    [82.69, 0],
    [82.7, 1],
    [83.5, 2],
    [84.4, 3],
    [85.3, 4],
    [86.1, 5],
  ])("at %d bar have %d steps open, each passing its own flow", (pressure, steps) => {
    const { flow, steamSafetyValvesOpen } = at(pressure)
    expect(steamSafetyValvesOpen).toBe(steps)
    const safety = STEPS.slice(0, steps).reduce(
      (sum, [rated, ratedAt]) => sum + rated * (pressure / ratedAt),
      0,
    )
    // The rated pressures of the table are rounded to 0.001 bar
    expect(flow).toBeCloseTo(RELIEF * (pressure / 76.3) + safety, 1)
  })

  // Above 3 % over the highest setting all steps pass more than rated, in proportion to the pressure
  it("pass their rated flows in proportion to the absolute pressure", () => {
    const perBar = (pressure: number) => (at(pressure).flow - RELIEF * (pressure / 76.3)) / pressure
    expect(perBar(90)).toBeCloseTo(perBar(86.1), 9)
  })

  it.each([
    [1, 82.7],
    [2, 83.5],
    [3, 84.4],
    [4, 85.3],
    [5, 86.1],
  ])("keeps step %d open until 5 %% below its setting of %d bar", (step, setting) => {
    const valves = createSteamValves()
    valves.step(setting)
    valves.step(setting * 0.95 + 0.01)
    expect(valves.readout().steamSafetyValvesOpen).toBe(step)
    valves.step(setting * 0.95 - 0.01)
    expect(valves.readout().steamSafetyValvesOpen).toBe(step - 1)
    // Shut again, it stays shut below its setting
    valves.step(setting - 0.01)
    expect(valves.readout().steamSafetyValvesOpen).toBe(step - 1)
  })
})

describe("steam pressure zones", () => {
  it("are yellow from the relief valves and red from the first safety valve", () => {
    expect(STEAM_PRESSURE_ZONES.map(({ level, at: from }) => [level, from])).toEqual([
      ["alarm", 78.6],
      ["scram", 82.7],
    ])
  })
})

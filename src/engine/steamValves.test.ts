import { describe, expect, it } from "vitest"
import { createSteamValves, STEAM_PRESSURE_ZONES } from "./steamValves.ts"

const RELIEF = 4 * 74.9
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

describe("steam safety valves", () => {
  it.each([
    [82.69, 0],
    [82.7, 1],
    [83.5, 2],
    [84.4, 3],
    [85.3, 4],
    [86.1, 5],
  ])("at %d bar have %d steps open, each a fifth of 1908 kg/s at 82.7 bar", (pressure, steps) => {
    const { flow, steamSafetyValvesOpen } = at(pressure)
    expect(steamSafetyValvesOpen).toBe(steps)
    expect(flow).toBeCloseTo(RELIEF * (pressure / 76.3) + (steps / 5) * 1908 * (pressure / 82.7), 9)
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

import { describe, expect, it } from "vitest"
import { createDraw, startCommand } from "./drawStart.ts"
import { PRESET_NAMES, takesHistory } from "./engine/index.ts"
import type { PresetId } from "./engine/index.ts"

const LOWEST = () => 0
const HIGHEST = () => 0.999999
// Gives these numbers in turn
const inTurn =
  (...numbers: number[]) =>
  () =>
    numbers.shift() ?? Number.NaN

describe("draw of a start", () => {
  it.each([
    ["cold-shutdown", { power: 30, hours: 12 }, { power: 100, hours: 72 }],
    ["hot-standby", { power: 30, hours: 2 }, { power: 100, hours: 72 }],
    ["critical", { power: 30, hours: 2 }, { power: 100, hours: 72 }],
  ] as const)("draws %s within its range", (preset, low, high) => {
    expect(createDraw("", LOWEST)(preset)).toEqual({ history: low, speedOffset: -0.2 })
    expect(createDraw("", HIGHEST)(preset)).toEqual({ history: high, speedOffset: expect.closeTo(0.4, 5) })
  })

  it.each(["power-1", "power-10", "power-100"] as const)("draws no history for %s", (preset) => {
    expect(createDraw("", LOWEST)(preset)).toEqual({ speedOffset: -0.2 })
    expect(createDraw("?xenon=80,6", LOWEST)(preset)).toEqual({ speedOffset: -0.2 })
  })

  it.each([
    ["the lowest, slow", 0, 0, -0.2],
    ["the highest, slow", 0.999999, 0, -0.4],
    ["the lowest, fast", 0, 0.5, 0.2],
    ["the highest, fast", 0.999999, 0.999999, 0.4],
  ])("draws %s speed offset, for every preset and xenon asked for", (_which, size, direction, offset) => {
    for (const search of ["", "?xenon=off", "?xenon=80,6"])
      for (const preset of Object.keys(PRESET_NAMES) as PresetId[]) {
        // A drawn history takes two numbers first
        const past = search === "" && takesHistory(preset) ? [0, 0] : []
        const drawn = createDraw(search, inTurn(...past, size, direction))(preset)
        expect(drawn.speedOffset).toBeCloseTo(offset, 5)
      }
  })

  it.each<PresetId>(["cold-shutdown", "critical", "power-10"])(
    "starts %s without xenon with off",
    (preset) => {
      expect(createDraw("?xenon=off", LOWEST)(preset)).toEqual({
        iodineXenon: { iodine: 0, xenon: 0 },
        speedOffset: -0.2,
      })
    },
  )

  it("takes a fixed history from the address", () => {
    expect(createDraw("?xenon=80,6", LOWEST)("cold-shutdown")).toEqual({
      history: { power: 80, hours: 6 },
      speedOffset: -0.2,
    })
  })

  it.each(["", "on", "80", "80,", ",6", "80,6,1", "a,6", "101,6", "-1,6", "80,-1", "80,Infinity"])(
    "ignores xenon=%s",
    (value) => {
      expect(createDraw(`?xenon=${value}`, LOWEST)("hot-standby")).toEqual({
        history: { power: 30, hours: 2 },
        speedOffset: -0.2,
      })
    },
  )
})

describe("load of a choice", () => {
  const choice = { preset: "hot-standby", history: "choose", power: 80, hours: 6 } as const

  it("leaves the history to the draw with surprise", () => {
    expect(startCommand({ ...choice, history: "surprise" })).toEqual({
      type: "loadPreset",
      preset: "hot-standby",
    })
  })

  it("carries the chosen history, moved into its ranges", () => {
    expect(startCommand(choice)).toMatchObject({ history: { power: 80, hours: 6 } })
    expect(startCommand({ ...choice, preset: "cold-shutdown", power: 5 })).toMatchObject({
      history: { power: 30, hours: 12 },
    })
    expect(startCommand({ ...choice, power: 200, hours: 100 })).toMatchObject({
      history: { power: 100, hours: 72 },
    })
  })

  it("carries no xenon with none", () => {
    expect(startCommand({ ...choice, history: "none" })).toMatchObject({
      iodineXenon: { iodine: 0, xenon: 0 },
    })
  })

  it.each(["choose", "none"] as const)("carries nothing for a power preset with %s", (history) => {
    expect(startCommand({ ...choice, preset: "power-10", history })).toEqual({
      type: "loadPreset",
      preset: "power-10",
    })
  })
})

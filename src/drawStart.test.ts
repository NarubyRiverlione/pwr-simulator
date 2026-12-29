import { describe, expect, it } from "vitest"
import { createDraw, startCommand } from "./drawStart.ts"
import type { PresetId } from "./engine/index.ts"

const LOWEST = () => 0
const HIGHEST = () => 0.999999

describe("draw of a start", () => {
  it.each([
    ["cold-shutdown", { power: 30, hours: 12 }, { power: 100, hours: 72 }],
    ["hot-standby", { power: 30, hours: 2 }, { power: 100, hours: 72 }],
    ["critical", { power: 30, hours: 2 }, { power: 100, hours: 72 }],
  ] as const)("draws %s within its range", (preset, low, high) => {
    expect(createDraw("", LOWEST)(preset)).toEqual({ history: low })
    expect(createDraw("", HIGHEST)(preset)).toEqual({ history: high })
  })

  it.each(["power-1", "power-10", "power-100"] as const)("draws nothing for %s", (preset) => {
    expect(createDraw("")(preset)).toEqual({})
    expect(createDraw("?xenon=80,6")(preset)).toEqual({})
  })

  it.each<PresetId>(["cold-shutdown", "critical", "power-10"])(
    "starts %s without xenon with off",
    (preset) => {
      expect(createDraw("?xenon=off")(preset)).toEqual({ iodineXenon: { iodine: 0, xenon: 0 } })
    },
  )

  it("takes a fixed history from the address", () => {
    expect(createDraw("?xenon=80,6", LOWEST)("cold-shutdown")).toEqual({ history: { power: 80, hours: 6 } })
  })

  it.each(["", "on", "80", "80,", ",6", "80,6,1", "a,6", "101,6", "-1,6", "80,-1", "80,Infinity"])(
    "ignores xenon=%s",
    (value) => {
      expect(createDraw(`?xenon=${value}`, LOWEST)("hot-standby")).toEqual({
        history: { power: 30, hours: 2 },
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

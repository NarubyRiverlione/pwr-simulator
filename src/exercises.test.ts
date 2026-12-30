import { describe, expect, it } from "vitest"
import { hoursRange, POWER_RANGE, startCommand } from "./drawStart.ts"
import { EXERCISES } from "./exercises.ts"

const past = { iodineXenon: { iodine: 0, xenon: 0 } }
const scrammed = (hours: number) => ({ history: { power: 100, hours } })

describe("exercises", () => {
  it("start the preset and history of each, in the order of the page", () => {
    expect(EXERCISES.map(({ title, choice }) => [title, startCommand(choice)])).toEqual([
      ["First start-up", { type: "loadPreset", preset: "hot-standby", ...past }],
      ["At the xenon peak", { type: "loadPreset", preset: "hot-standby", ...scrammed(8) }],
      ["Critical at the peak", { type: "loadPreset", preset: "critical", ...scrammed(8) }],
      ["Cold, a day and a half later", { type: "loadPreset", preset: "cold-shutdown", ...scrammed(36) }],
    ])
  })

  it("keeps every history within the ranges of Choose", () => {
    for (const { choice } of EXERCISES.filter(({ choice }) => choice.history === "choose")) {
      const [low, high] = hoursRange(choice.preset)
      expect(choice.hours).toBeGreaterThanOrEqual(low)
      expect(choice.hours).toBeLessThanOrEqual(high)
      expect(choice.power).toBeGreaterThanOrEqual(POWER_RANGE[0])
      expect(choice.power).toBeLessThanOrEqual(POWER_RANGE[1])
    }
  })
})

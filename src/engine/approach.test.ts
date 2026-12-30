import { describe, expect, it } from "vitest"
import { approach } from "./approach.ts"

describe("approach", () => {
  it.each([
    ["up", 1, 5, 2, 3],
    ["down", 5, 1, 2, 3],
    ["up to the target and no further", 4, 5, 2, 5],
    ["down to the target and no further", 2, 1, 2, 1],
    ["nowhere at the target", 5, 5, 2, 5],
  ])("moves %s", (_, value, target, most, expected) => {
    expect(approach(value, target, most)).toBe(expected)
  })
})

import { describe, expect, it } from "vitest"
import { runFor } from "../run-plant.ts"

describe("edge: every scenario", () => {
  it("produces no invalid numbers", () => {
    for (const value of Object.values(runFor(86_400))) expect(Number.isFinite(value)).toBe(true)
  })
})

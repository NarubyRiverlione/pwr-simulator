import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"

describe("engine", () => {
  it("starts at plant time zero", () => {
    expect(createEngine().snapshot().plantTime).toBe(0)
  })

  it("advances plant time by one step per call", () => {
    const engine = createEngine()
    engine.step()
    expect(engine.snapshot().plantTime).toBeCloseTo(STEP_SECONDS, 12)
  })

  it("does not drift over a long run", () => {
    const engine = createEngine()
    for (let i = 0; i < 36_000; i++) engine.step()
    expect(engine.snapshot().plantTime).toBeCloseTo(3600, 9)
  })
})

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { runFor } from "../run-plant.ts"

// Recorded run, compared with a tolerance (spec: golden runs)
const recorded = JSON.parse(readFileSync(new URL("idle-hour.json", import.meta.url), "utf8")) as {
  plantTime: number
}

describe("golden: one hour of plant time", () => {
  it("matches the recorded run", () => {
    expect(runFor(3600).plantTime).toBeCloseTo(recorded.plantTime, 6)
  })
})

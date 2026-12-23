import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"

// Recorded main values over time, compared with a tolerance (spec: recorded runs)
const recorded = JSON.parse(readFileSync(new URL("hold-presets.json", import.meta.url), "utf8")) as Record<
  "cold-shutdown" | "hot-standby" | "critical",
  { coolantAverage: number; pressure: number; power: number }
>

describe("golden: hold each preset for 1 hour", () => {
  it.each(["cold-shutdown", "hot-standby", "critical"] as const)("%s does not drift", (preset) => {
    const { final, samples } = runScenario({ preset, seconds: 3600 })
    expect(final.plantTime).toBeCloseTo(3600, 6)
    expect(final.alarms).toEqual([])
    expect(samples).toHaveLength(61)
    for (const sample of samples) {
      expect(sample.coolantAverage).toBeCloseTo(recorded[preset].coolantAverage, 3)
      expect(sample.pressure).toBeCloseTo(recorded[preset].pressure, 3)
      expect(sample.power).toBeCloseTo(recorded[preset].power, 6)
    }
  })
})

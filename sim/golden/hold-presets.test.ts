import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// Recorded main values over time, compared with a tolerance (spec: recorded runs)
const recorded = JSON.parse(readFileSync(new URL("hold-presets.json", import.meta.url), "utf8")) as Record<
  "cold-shutdown" | "hot-standby" | "critical" | "power-1" | "power-10" | "power-100",
  // Power and count rate every ten minutes; at critical the source makes them climb
  { coolantAverage: number; pressure: number; reactivity: number; power: number[]; countRate: number[] }
>

describe("golden: hold each preset for 1 hour", () => {
  const holds = (preset: keyof typeof recorded) => {
    // Percent the level is off its program at most, over every second
    let off = 0
    const { final, samples } = runScenario(SCENARIOS[`hold-${preset}`], undefined, (s) => {
      off = Math.max(off, Math.abs(s.steamGeneratorLevel - s.programmedLevel))
    })
    if (preset !== "power-100") expect(off).toBeLessThan(1)
    expect(final.plantTime).toBeCloseTo(3600, 6)
    expect(final.alarms).toEqual([])
    expect(samples).toHaveLength(61)
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])
    for (const sample of samples) {
      expect(sample.coolantAverage).toBeCloseTo(recorded[preset].coolantAverage, 3)
      expect(sample.pressure).toBeCloseTo(recorded[preset].pressure, preset.startsWith("power-") ? 2 : 3)
      expect(sample.reactivity).toBeCloseTo(recorded[preset].reactivity, 1)
      // At critical the core's few tens of kW, climbing on the source, warm the plant a trace
      // At power it settles from the rounded rod position, by less still
      const digits = preset === "cold-shutdown" || preset === "hot-standby" ? 6 : 3
      expect(sample.steamPressure).toBeCloseTo(samples[0]?.steamPressure as number, digits)
      if (preset === "critical" || preset.startsWith("power-"))
        expect(Math.abs(sample.reactivity)).toBeLessThanOrEqual(10)
    }
    const tens = samples.filter((_, minute) => minute % 10 === 0)
    // Within 0.1 %, as the values span many decades
    for (const key of ["power", "countRate"] as const)
      for (const [i, sample] of tens.entries())
        expect(sample[key] / (recorded[preset][key][i] as number)).toBeCloseTo(1, 3)
  }

  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10"] as const)(
    "%s does not drift",
    holds,
  )

  // Parked: the plant has no full power until the turbine of epic 3 (ADR 0012); its recorded values stay
  it.skip.each(["power-100"] as const)("%s does not drift (parked until epic 3, ADR 0012)", holds)
})

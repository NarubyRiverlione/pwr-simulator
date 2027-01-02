import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { PRESETS } from "../../src/engine/presets.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// Recorded main values over time, compared with a tolerance (spec: recorded runs)
const recorded = JSON.parse(readFileSync(new URL("hold-presets.json", import.meta.url), "utf8")) as Record<
  "cold-shutdown" | "hot-standby" | "critical" | "power-1" | "power-10" | "power-100",
  // Power and count rate every ten minutes; at critical the source makes them climb
  { coolantAverage: number; pressure: number; reactivity: number; power: number[]; countRate: number[] }
>

// The full power targets of ADR 0009
function expectFullPowerPlant(snapshot: Snapshot) {
  expect(Math.abs(snapshot.coolantAverage - 309)).toBeLessThanOrEqual(2)
  expect(Math.abs(snapshot.hotLeg - 325)).toBeLessThanOrEqual(4)
  expect(Math.abs(snapshot.coldLeg - 290)).toBeLessThanOrEqual(4)
  expect(Math.abs(snapshot.steamPressure - 70)).toBeLessThanOrEqual(1)
  expect(Math.abs(snapshot.fuel - 850)).toBeLessThanOrEqual(50)
}

describe("golden: hold each preset for 1 hour", () => {
  const holds = (preset: keyof typeof recorded) => {
    // Cold shutdown holds its low level, tripped on it; the others hold their programme
    const low = PRESETS[preset].steamGeneratorLevel
    // Percent the level is off that at most, over every second
    let off = 0
    const { final, samples } = runScenario(SCENARIOS[`hold-${preset}`], undefined, (s) => {
      off = Math.max(off, Math.abs(s.steamGeneratorLevel - (low ?? s.programmedLevel)))
    })
    expect(off).toBeLessThan(1)
    if (preset === "power-100") expectFullPowerPlant(final)
    expect(final.plantTime).toBeCloseTo(3600, 6)
    // At full load the boron is so low that the cold core would be short of margin, which is true (ADR 0023)
    const expected = preset === "power-100" ? ["cold-margin-low"] : []
    const standing = preset === "cold-shutdown" ? ["scram", "steam-generator-low"] : expected
    expect(final.alarms.map(({ id }) => id)).toEqual(standing)
    expect(samples).toHaveLength(61)
    const called = final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")
    expect(called.map(({ text }) => text)).toEqual(expected.map(() => "Alarm: Cold shutdown margin low"))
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

  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10", "power-100"] as const)(
    "%s does not drift",
    holds,
  )
})

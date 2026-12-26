import { describe, expect, it } from "vitest"
import { HOLD_POWER } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("golden: approach to critical by dilution", () => {
  // Close to the default limit on a busy machine
  it("reaches a critical reactor by dilution, without an alarm or a scram", { timeout: 120_000 }, () => {
    const { final, samples } = runScenario(SCENARIOS["dilute-to-critical"])

    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])
    const texts = final.log.map((entry) => entry.text)
    expect(texts.filter((text) => text.startsWith("Diluting"))).toEqual([
      "Diluting started: 20000 L of water",
      expect.stringMatching(/^Diluting stopped at .* of 20000 L$/),
    ])
    expect(final.injection).toBeNull()
    expect(final.boron).toBeLessThan(800)
    expect(Math.abs(final.reactivity)).toBeLessThanOrEqual(10)
    expect(final.power).toBeGreaterThanOrEqual(HOLD_POWER)

    const file = new URL("dilute-to-critical.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      boron: { value: (s) => s.boron, within: 0.5 },
      reactivity: { value: (s) => s.reactivity, within: 1 },
      countRate: { value: (s) => s.countRate, within: 0.01, relative: true },
      power: { value: (s) => s.power, within: 0.01, relative: true },
    })
    expect(differences).toEqual([])
  })
})

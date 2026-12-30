import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("golden: pull the vacuum from cold", () => {
  it("lets the condenser shut-off go below 150 mbar, after about 55 minutes on three pumps", () => {
    // The last second shut off and the first one free; the replay writes over them with the same
    const seen: { shut?: Snapshot; free?: Snapshot; sealed?: number } = {}
    const { final, samples } = runScenario(SCENARIOS["pull-vacuum"], undefined, (s) => {
      if (s.plantTime === 0) Object.assign(seen, { shut: undefined, free: undefined, sealed: undefined })
      // The vacuum pumps start once the glands are sealed, after the heat-up to 8 bar of steam
      if (s.glandSteam) seen.sealed ??= s.plantTime
      if (s.condenserShutOffCause === "vacuum") seen.shut = s
      else if (s.condenserShutOffCause === null) seen.free ??= s
    })

    expect(samples[0]?.condenserShutOffCause).toBe("cooling water")
    expect(seen.shut?.condenserPressure).toBeGreaterThanOrEqual(150)
    expect(seen.free?.condenserPressure).toBeLessThan(150)
    const pulled = (seen.free?.plantTime ?? 0) - (seen.sealed ?? 0)
    expect(pulled).toBeGreaterThan(50 * 60)
    expect(pulled).toBeLessThan(65 * 60)
    expect(final.condenserShutOff).toBe(false)
    // The cold coolant still shuts the bypass, so nothing warns
    expect(final.status).toContain("BYPASS SHUT OFF: COOLANT COLD")
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])

    const file = new URL("pull-vacuum.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      condenserPressure: { value: (s) => s.condenserPressure, within: 0.01, relative: true },
    })
    expect(differences).toEqual([])
  }, 60_000)
})

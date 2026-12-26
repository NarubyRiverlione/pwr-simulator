/**
 * Compares the playback speeds over a short scram and restart.
 * Its own file, so that it runs beside the 48 hour run in scram-restart.test.ts instead of after it.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { HOLD_POWER } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS, SHORT_SCRAM_AT } from "../scenarios.ts"
import { expectRaisedPower } from "./bands.ts"

describe("golden: short scram from about 30 % and restart", () => {
  // The runner itself throws when a playback speed gives another result
  it("runs the same at every playback speed", { timeout: 120_000 }, () => {
    const { final, samples } = runScenario(SCENARIOS["scram-restart-short"])
    expectRaisedPower(samples[SHORT_SCRAM_AT / 60] as Snapshot)
    expect(final.log.filter((e) => e.kind === "scram").map((e) => e.text)).toEqual(["SCRAM: manual"])
    expect(final.log.map((entry) => entry.text)).toContain("Scram reset")
    expect(final.scram).toBeNull()
    expect(final.power).toBeGreaterThanOrEqual(HOLD_POWER)
  })
})

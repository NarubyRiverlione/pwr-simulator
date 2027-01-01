/**
 * Feed pumps lost at 100 % (ADR 0023): both, where the new scram comes first, and one, where the level scram does.
 */
import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { DISTURBED_AT } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// Runs a scenario and keeps every second
function run(name: "feed-pumps-lost-full" | "feed-pump-lost-full") {
  const seen: Snapshot[] = []
  const { final } = runScenario(SCENARIOS[name], undefined, (s, second) => {
    seen[second] = s
  })
  const scrammed = seen.findIndex((s) => s.scram !== null)
  // t of water left in the steam generators at the least; they are dry at 55 t
  const least = Math.min(...seen.map((s) => s.steamWater.held)) / 1000
  return { seen, final, scrammed, least }
}

describe("edge: feed pumps lost at 100 %", () => {
  it("both: scrams on feedwater below steam flow first, and no steam generator runs dry", () => {
    const { seen, final, scrammed, least } = run("feed-pumps-lost-full")

    // Measured 18 s, as the research
    expect(scrammed - DISTURBED_AT).toBeGreaterThan(15)
    expect(scrammed - DISTURBED_AT).toBeLessThan(21)
    expect(seen[scrammed]?.scram).toBe("feedwater below steam flow")
    expect(seen[scrammed]?.steamGeneratorLevel).toBeGreaterThan(11.5)
    expect(seen[DISTURBED_AT + 60]?.startUpFeedPump).toBe(true)

    // Measured 138 t; the research has 107 t with the later scram at 11.5 %, and 26 t more with this one
    expect(Math.abs(least - 138)).toBeLessThan(5)
    // Measured: off the scale for 19 minutes, against 28 in the research with the later scram
    const off = seen.filter((s) => s.steamGeneratorLevel <= 0).length / 60
    expect(Math.abs(off - 19)).toBeLessThan(3)
    // Measured: above 11.5 % again 27 minutes after the loss, against 35 in the research
    const back = seen.findIndex((s, second) => second > scrammed + 300 && s.steamGeneratorLevel > 11.5)
    expect(Math.abs((back - DISTURBED_AT) / 60 - 27)).toBeLessThan(4)
    expect(final.end).toBeNull()
    expect(Math.abs(final.steamGeneratorLevel - final.programmedLevel)).toBeLessThan(2)
  }, 120_000)

  it("one: too little for the new scram, and the level scram follows", () => {
    const { seen, final, scrammed, least } = run("feed-pump-lost-full")

    // Measured 95 s; the research has 97 s
    expect(Math.abs(scrammed - DISTURBED_AT - 95)).toBeLessThan(10)
    expect(seen[scrammed]?.scram).toBe("steam generator level low")
    expect(Math.abs(least - 136)).toBeLessThan(5)
    expect(final.end).toBeNull()
    expect(final.steamGeneratorLevel).toBeGreaterThan(25)
  }, 120_000)
})

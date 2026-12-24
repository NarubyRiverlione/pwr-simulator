import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

describe("edge: withdrawal tried while cold", () => {
  it("leaves every rod in and says why", () => {
    const { final } = runScenario(SCENARIOS["cold-withdrawal"])
    expect(final.rods.SA).toEqual([0, 0])
    expect(final.status).toContain("WITHDRAWAL BLOCKED: COOLANT BELOW 288 °C")
    // The lever is still held
    expect(final.alarms).toEqual([{ id: "coolant-cold", state: "new" }])
    expect(final.log.map((entry) => entry.text)).toContain("Alarm: Coolant cold, withdrawal blocked")
  })
})

import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"

describe("edge: withdrawal tried while cold", () => {
  it("leaves every rod in and says why", () => {
    const { final } = runScenario({
      preset: "cold-shutdown",
      seconds: 60,
      operate: (snapshot, send) => {
        if (snapshot.plantTime === 1) send({ type: "selectRods", selection: "SA" })
        if (snapshot.plantTime === 2) send({ type: "moveRods", direction: "out" })
      },
    })
    expect(final.rods.SA).toEqual([0, 0])
    expect(final.status).toContain("WITHDRAWAL BLOCKED: COOLANT BELOW 288 °C")
    // The lever is still held
    expect(final.alarms).toEqual([{ id: "coolant-cold", state: "new" }])
    expect(final.log.map((entry) => entry.text)).toContain("Alarm: Coolant cold, withdrawal blocked")
  })
})

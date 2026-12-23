import { describe, expect, it } from "vitest"
import type { CommandResult, Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"

const REASON = "Pump 1 start refused: pressure below 25 bar"

describe("edge: pressure control switched off", () => {
  it("sags until a pump start is refused, and recovers when switched on again", () => {
    // The operator keeps no state of its own: the runner replays the scenario at every speed
    const seen: { result?: CommandResult; sagged?: Snapshot } = {}
    const { final } = runScenario({
      preset: "cold-shutdown",
      seconds: 2 * 3600,
      operate: (snapshot, send) => {
        if (snapshot.plantTime === 0) send({ type: "switchPressureControl", on: false })
        if (snapshot.plantTime === 3600) {
          seen.sagged = snapshot
          seen.result = send({ type: "switchPump", pump: 0, on: true })
          send({ type: "switchPressureControl", on: true })
        }
      },
    })
    expect(seen.sagged).toMatchObject({ pressureControl: false, heaters: 0 })
    expect(seen.sagged?.pressure).toBeLessThan(25)
    expect(seen.result).toEqual({ ok: false, reason: REASON })
    expect(final.pumps[0]).toBe(false)
    expect(final.pressure).toBeCloseTo(26, 0)
    expect(final.alarms).toEqual([])
  })

  it("starts a pump from the cold shutdown preset with control on", () => {
    const { final } = runScenario({
      preset: "cold-shutdown",
      seconds: 3600,
      operate: (snapshot, send) => {
        if (snapshot.plantTime === 1800)
          for (const pump of [0, 1, 2, 3]) send({ type: "switchPump", pump, on: true })
      },
    })
    expect(final.pumps).toEqual([true, true, true, true])
  })
})

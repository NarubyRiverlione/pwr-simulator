import { describe, expect, it } from "vitest"
import type { CommandResult, Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const REASON = "Pump 1 start refused: pressure below 25 bar"

describe("edge: pressure control switched off", () => {
  it("sags until a pump start is refused, and recovers when switched on again", () => {
    const seen: { result?: CommandResult; sagged?: Snapshot } = {}
    const scenario = SCENARIOS["pressure-control-off"]
    const { final } = runScenario({
      ...scenario,
      operate: (snapshot, send) => {
        if (snapshot.plantTime === 3600) seen.sagged = snapshot
        scenario.operate?.(snapshot, (command) => {
          const result = send(command)
          if (command.type === "switchPump") seen.result = result
          return result
        })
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
    const { final } = runScenario(SCENARIOS["pump-start"])
    expect(final.pumps).toEqual([true, true, true, true])
  })
})

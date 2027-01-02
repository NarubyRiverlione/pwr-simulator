import { describe, expect, it } from "vitest"
import type { CommandResult, Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import type { NamedScenario } from "../scenarios.ts"
import { RESTORE_AT, SCENARIOS, SHORT_RESTORE_AT } from "../scenarios.ts"

const REASON = "Pump 1 start refused: pressure below 25 bar"

function expectRefusedAndRecovered(scenario: NamedScenario, restoreAt: number) {
  const seen: { result?: CommandResult; sagged?: Snapshot } = {}
  const { final } = runScenario({
    ...scenario,
    operate: (snapshot, send) => {
      if (snapshot.plantTime === restoreAt) seen.sagged = snapshot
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
  // Only the two it starts with: cold shutdown is tripped on the low steam generator level
  expect(final.alarms.map(({ id, state }) => [id, state])).toEqual([
    ["scram", "acknowledged"],
    ["steam-generator-low", "acknowledged"],
  ])
}

describe("edge: pressure control switched off", () => {
  // Two hours of plant time, stepped once
  it("sags until a pump start is refused, and recovers when switched on again", () => {
    expectRefusedAndRecovered(SCENARIOS["pressure-control-off"], RESTORE_AT)
  })

  // The shorter run: the runner throws when a playback speed gives another result
  it("runs the same at every playback speed", () => {
    expectRefusedAndRecovered(SCENARIOS["pressure-control-off-short"], SHORT_RESTORE_AT)
  })

  it("starts a pump from the cold shutdown preset with control on", () => {
    const { final } = runScenario(SCENARIOS["pump-start"])
    expect(final.pumps).toEqual([true, true, true, true])
  })
})

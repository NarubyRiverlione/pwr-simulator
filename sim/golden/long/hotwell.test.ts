/**
 * The long whole-plant runs of src/engine/hotwell.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { runHolding } from "../../operators.ts"
import { createEngine } from "../../../src/engine/engine.ts"
import type { Engine, Snapshot } from "../../../src/engine/engine.ts"
import type { AlarmId } from "../../../src/engine/protection/alarms.ts"

const WARNINGS = ["hotwell-low", "hotwell-high", "tank-low"]

const warnings = ({ alarms }: Snapshot) =>
  alarms.filter(({ id }) => WARNINGS.includes(id)).map(({ id }) => id)

describe("hotwell and storage tank warnings", () => {
  // Without a condenser and with the relief valves fully open the steam is lost, and the hotwell feeds the loss
  const letOut = () => {
    const engine = createEngine("power-10")
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchCoolingWaterPump", pump, on: false })
    engine.send({ type: "setSteamReliefMode", mode: "manual" })
    engine.send({ type: "setSteamReliefOpening", percent: 100 })
    return engine
  }

  const untilWarned = (engine: Engine, id: AlarmId) => {
    let snapshot = engine.snapshot()
    while (
      !snapshot.alarms.some((alarm) => alarm.id === id) &&
      snapshot.plantTime < 7200 &&
      snapshot.end === null
    )
      snapshot = runHolding(engine, 1)
    return snapshot
  }

  it("warns of a low storage tank while the relief valves let steam out", () => {
    const low = untilWarned(letOut(), "tank-low")
    expect(warnings(low)).toContain("tank-low")
    expect(low.tankContent).toBeLessThan(901)
    expect(low.log.map((entry) => entry.text)).toContain("Alarm: Storage tank low")
  }, 60_000)
})

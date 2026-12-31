/**
 * The long whole-plant runs of src/engine/levelControl.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { bypassFlow } from "../../../src/engine/bypass.ts"
import { createEngine } from "../../../src/engine/engine.ts"
import type { Engine, Snapshot } from "../../../src/engine/engine.ts"

const HOUR = 3600

const run = (engine: Engine, seconds: number, watch: (now: Snapshot) => void = () => undefined) => {
  for (let second = 0; second < seconds; second++) {
    for (let i = 0; i < 10; i++) engine.step()
    watch(engine.snapshot())
  }
  return engine.snapshot()
}

describe("feedwater valve in automatic", () => {
  it("takes a load step from 10 to 30 % and back without a level warning", () => {
    const engine = createEngine("power-10")
    const start = engine.snapshot()
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "selectRods", selection: "sequence" })
    let steam = start.steamFlow
    let lowest = start.steamGeneratorLevel
    let highest = lowest
    const warned = new Set<string>()
    // The operator sets the bypass to the steam flow wanted and holds the coolant with the rods, as a bare step would
    // cool it until the bypass shuts off
    const operate = (now: Snapshot) => {
      for (const scram of now.blockableScrams)
        if (!now.blockedScrams.includes(scram) && scram !== "source-range")
          engine.send({ type: "blockScram", scram, on: true })
      const percent = Math.min((100 * steam) / bypassFlow(1, now.steamPressure), 100)
      engine.send({ type: "setBypassOpening", percent })
      const off = now.coolantAverage - start.coolantAverage
      const direction = off < -1 ? "out" : off > 1 ? "in" : null
      if (direction === null) engine.send({ type: "releaseRods" })
      else if (now.lever !== direction) engine.send({ type: "moveRods", direction })
      lowest = Math.min(lowest, now.steamGeneratorLevel)
      highest = Math.max(highest, now.steamGeneratorLevel)
      for (const { id } of now.alarms) warned.add(id)
    }
    steam = 3 * start.steamFlow
    const up = run(engine, HOUR / 2, operate)
    expect(up.steamFlow).toBeCloseTo(steam, -1)
    expect(up.scram).toBeNull()
    steam = start.steamFlow
    const down = run(engine, HOUR / 2, operate)
    expect(down.steamFlow).toBeCloseTo(steam, -1)
    expect(lowest).toBeGreaterThan(25)
    expect(highest).toBeLessThan(60)
    expect([...warned].filter((id) => id.startsWith("steam-generator"))).toEqual([])
    expect(Math.abs(down.steamGeneratorLevel - down.programmedLevel)).toBeLessThan(1)
  })
})

/**
 * The long whole-plant runs of src/engine/glandSteam.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../../../src/engine/engine.ts"
import type { Engine } from "../../../src/engine/engine.ts"

const glands = (open: boolean) => ({ type: "switchGlandSteam", open }) as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}

describe("the air past the glands", () => {
  it("lets the atmosphere in after about an hour and a half without pumps: the vacuum breaker", () => {
    const sealed = createEngine("hot-standby")
    const open = createEngine("hot-standby")
    open.send(glands(false))
    for (const plant of [sealed, open])
      for (let pump = 0; pump < 3; pump++) plant.send({ type: "switchVacuumPump", pump, position: "off" })
    run(open, 3600)
    expect(open.snapshot().condenserPressure).toBeLessThan(800)
    run(open, 3600)
    run(sealed, 2 * 3600)
    expect(open.snapshot().condenserPressure).toBeCloseTo(1013, -1)
    expect(sealed.snapshot().condenserPressure).toBeLessThan(100)
  })
})

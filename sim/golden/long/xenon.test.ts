/**
 * The xenon peak on the whole plant, here because coverage more than doubles its time. The peaks of all three trips are
 * checked on the iodine and xenon module in src/engine/core/xenon.test.ts, which this run bears out.
 */
import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../../../src/engine/engine.ts"

// Published values, read off the NRC graphs (docs/research/xenon.md, section 2)
const within10Percent = (value: number, published: number) =>
  expect(Math.abs(value / published - 1)).toBeLessThanOrEqual(0.1)

describe("iodine and xenon", () => {
  it("peaks after a scram from full power", () => {
    const engine = createEngine("power-100")
    engine.send({ type: "scram" })
    let highest = { xenon: 0, hour: 0 }
    // The neutron level ten minutes in, which the module holds from there on, and the highest after it
    let held = 0
    let after = 0
    for (let minute = 1; minute <= 12 * 60; minute++) {
      for (let i = 0; i < 60 / STEP_SECONDS; i++) engine.step()
      const { xenon, power } = engine.snapshot()
      if (xenon > highest.xenon) highest = { xenon, hour: minute / 60 }
      if (minute === 10) held = power
      else if (minute > 10) after = Math.max(after, power)
    }
    within10Percent(highest.xenon, 5030)
    within10Percent(highest.hour, 8.5)
    expect(after).toBeLessThanOrEqual(held)
  })
})

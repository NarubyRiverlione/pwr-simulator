/**
 * The long whole-plant runs of src/engine/protection/protection.test.ts, here because coverage more than doubles their time.
 */
import { describe, expect, it } from "vitest"
import { holdLevel } from "../../operators.ts"
import { createEngine } from "../../../src/engine/engine.ts"
import type { Command, Engine } from "../../../src/engine/engine.ts"
import type { ScramId } from "../../../src/engine/protection/scrams.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 10); i++) engine.step()
  return engine.snapshot()
}

// Steps until the condition holds
function until(engine: Engine, condition: () => boolean) {
  for (let i = 0; !condition(); i++) {
    expect(i).toBeLessThan(6000)
    engine.step()
  }
}

// Raises power from the critical preset towards a percentage, holding a small reactivity, with these scrams blocked
function raise(engine: Engine, to: number, blocks: readonly ScramId[], done: () => boolean) {
  engine.send({ type: "selectRods", selection: "sequence" })
  for (let second = 0; !done(); second++) {
    expect(second).toBeLessThan(6000)
    const { power, reactivity, period, blockableScrams, blockedScrams } = engine.snapshot()
    for (const scram of blocks)
      if (blockableScrams.includes(scram) && !blockedScrams.includes(scram))
        engine.send({ type: "blockScram", scram, on: true })
    const target = Math.min(3 * (to - power), 40)
    const rising = period !== null && period > 0 && period < 100
    if (reactivity < target - 1 && !rising) engine.send({ type: "moveRods", direction: "out" })
    else if (reactivity > target + 5) engine.send({ type: "moveRods", direction: "in" })
    else engine.send({ type: "releaseRods" })
    holdLevel(engine.snapshot(), engine.send)
    run(engine, 1)
  }
}

const BOTH: readonly ScramId[] = ["intermediate-range", "power-range-low"]

describe("scram reset with a condition standing", () => {
  const refused = { ok: false, reason: "Scram reset refused: source range high" }

  const unblockSource: Command = { type: "blockScram", scram: "source-range", on: false }

  // At 20 % power, so that the count rate is still far above its setpoint once the rods are in
  const atPower = () => {
    const engine = createEngine("critical")
    raise(engine, 30, BOTH, () => engine.snapshot().power > 20)
    return engine
  }

  const state = (engine: Engine) => {
    const { scram, blockedScrams, log } = engine.snapshot()
    return { scram, blockedScrams, log }
  }

  const expectRefused = (engine: Engine) => {
    const before = state(engine)
    expect(engine.send({ type: "resetScram" })).toEqual(refused)
    expect(state(engine)).toEqual(before)
    expect(engine.snapshot().status).toContain(refused.reason)
  }

  const expectAccepted = (engine: Engine) => {
    expect(engine.send({ type: "resetScram" })).toEqual({ ok: true })
    expect(run(engine, 0.1).scram).toBeNull()
  }

  it("is refused while the first cause stands, and accepted once it no longer does", () => {
    const engine = atPower()
    engine.send(unblockSource)
    expect(run(engine, 3).scram).toBe("source range high")
    expectRefused(engine)
    until(engine, () => engine.snapshot().countRate < 1e5)
    expectAccepted(engine)
  })
})

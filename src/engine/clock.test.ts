import { describe, expect, it } from "vitest"
import { createClock } from "./clock.ts"
import { createEngine } from "./engine.ts"
import type { PlaybackSpeed } from "./engine.ts"

function setUp(speed: PlaybackSpeed) {
  const engine = createEngine()
  engine.send({ type: "setSpeed", speed })
  return { engine, clock: createClock(engine) }
}

describe("clock", () => {
  it("holds plant time while paused", () => {
    const { engine, clock } = setUp(0)
    clock.advance(1000)
    expect(engine.snapshot().plantTime).toBe(0)
  })

  it.each([1, 10, 60, 300] as const)("runs %d seconds of plant time per real second", (speed) => {
    const { engine, clock } = setUp(speed)
    for (let i = 0; i < 100; i++) clock.advance(0.1)
    expect(engine.snapshot().plantTime).toBeCloseTo(10 * speed, 9)
  })

  it("carries part of a step over to the next call", () => {
    const { engine, clock } = setUp(1)
    for (let i = 0; i < 100; i++) clock.advance(0.016)
    expect(engine.snapshot().plantTime).toBeCloseTo(1.6, 9)
  })

  it.each([1, 10, 60, 300] as const)("gives the same plant at %d× for the same plant time", (speed) => {
    const { engine, clock } = setUp(speed)
    clock.advance(600 / speed)
    const reference = createEngine()
    for (let i = 0; i < 6000; i++) reference.step()
    const { speed: _speed, log: _log, ...plant } = engine.snapshot()
    const { speed: _other, log: _none, ...expected } = reference.snapshot()
    expect(plant).toEqual(expected)
  })
})

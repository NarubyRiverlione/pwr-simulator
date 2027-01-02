import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../engine.ts"
import type { Engine } from "../engine.ts"
import type { PresetId } from "../presets.ts"
import { createDecayHeat } from "./decayHeat.ts"
import { leftBy } from "./powerHistory.ts"
import type { PowerHistory } from "./powerHistory.ts"
import { createIodineXenon, steadyIodineXenon } from "./xenon.ts"

const DRAWN = ["cold-shutdown", "hot-standby", "critical"] as const

// The corners of the drawn range, and the xenon peak of a scram from full power
const RANGE: readonly PowerHistory[] = [
  { power: 30, hours: 2 },
  { power: 30, hours: 72 },
  { power: 100, hours: 2 },
  { power: 100, hours: 8 },
  { power: 100, hours: 72 },
]

function loaded(preset: PresetId, history?: PowerHistory): Engine {
  const engine = createEngine()
  engine.send({ type: "loadPreset", preset, ...(history && { history }) })
  return engine
}

function run(engine: Engine, seconds: number) {
  for (let i = 0; i < seconds / STEP_SECONDS; i++) engine.step()
  return engine.snapshot()
}

describe("power history", () => {
  // Minute by minute: a long run at the power, and then nothing
  it.each(RANGE)("leaves what a run of $power % and $hours h does", ({ power, hours }) => {
    const poison = createIodineXenon(steadyIodineXenon(power / 100))
    const decay = createDecayHeat(power / 100)
    for (let minute = 0; minute < hours * 60; minute++) {
      poison.step(0, 60)
      decay.step(0, 60)
    }
    const left = leftBy({ power, hours })
    expect(left.iodine).toBeCloseTo(poison.iodine(), 3)
    // Stepped, xenon takes the iodine of the start of a step
    expect(left.xenon / poison.xenon()).toBeCloseTo(1, 2)
    expect(left.decayHeat).toBeCloseTo(decay.heat() * 100, 6)
  })

  it.each(DRAWN)("is in the state of %s", (preset) => {
    const history = { power: 80, hours: 6 }
    const snapshot = loaded(preset, history).snapshot()
    expect(snapshot).toMatchObject({ history, ...leftBy(history) })
  })

  it("is named in one line of the log", () => {
    const log = loaded("hot-standby", { power: 80, hours: 6 }).snapshot().log
    expect(log.map((entry) => entry.text)).toEqual([
      "Loaded preset: Hot standby",
      "Power history: 80 % power, scram 6 h ago",
    ])
  })

  it.each(DRAWN)("is not there in %s without one", (preset) => {
    const snapshot = createEngine(preset).snapshot()
    expect(snapshot).toMatchObject({ history: null, iodine: 0, xenon: 0, decayHeat: 0 })
    // Cold shutdown also logs that it starts tripped
    expect(loaded(preset).snapshot().log).toHaveLength(preset === "cold-shutdown" ? 2 : 1)
  })

  it.each(["power-1", "power-10", "power-100"] as const)("is not taken by %s", (preset) => {
    const snapshot = loaded(preset, { power: 80, hours: 6 }).snapshot()
    expect(snapshot).toEqual(loaded(preset).snapshot())
  })

  it.each(RANGE)("leaves critical critical after $power % and $hours h", (history) => {
    const engine = loaded("critical", history)
    const start = engine.snapshot()
    expect(Math.abs(start.reactivity)).toBeLessThan(1e-6)
    expect(start.rods).toEqual(createEngine("critical").snapshot().rods)
    // Nothing but the xenon, which is on the move, takes it away from there
    const later = run(engine, 60)
    expect(Math.abs(later.reactivity + later.xenon - start.xenon)).toBeLessThan(1)
    expect(later.coolantAverage).toBeCloseTo(start.coolantAverage, 1)
  })

  it("takes about 410 ppm of boron for critical after a high peak", () => {
    const { boron } = loaded("critical", { power: 100, hours: 8 }).snapshot()
    expect(Math.abs(boron - 410)).toBeLessThan(15)
  })

  it.each(["cold-shutdown", "hot-standby"] as const)("leaves %s at rest", (preset) => {
    const engine = loaded(preset, { power: 100, hours: 12 })
    const start = engine.snapshot()
    const later = run(engine, 600)
    expect(later.boron).toBe(825)
    expect(later.coolantAverage).toBeCloseTo(start.coolantAverage, 0)
    expect(later.steamGeneratorLevel).toBeCloseTo(start.steamGeneratorLevel, 0)
    expect(later.alarms).toEqual(createEngine(preset).snapshot().alarms)
    expect(later.end).toBeNull()
  })
})

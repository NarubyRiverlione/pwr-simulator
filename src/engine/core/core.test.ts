import { describe, expect, it } from "vitest"
import { runHolding } from "../../../sim/operators.ts"
import { createEngine, STEP_SECONDS } from "../engine.ts"
import type { Engine } from "../engine.ts"
import { PRESETS } from "../presets.ts"
import type { Bank, PresetId } from "../presets.ts"
import type { RodSelection } from "../rods/drive.ts"
import { doppler, moderator, reactivity, rodWorth } from "./reactivity.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) engine.step()
  return engine.snapshot()
}

// Holds the lever on a selection for some seconds
function pull(engine: Engine, selection: RodSelection, seconds: number, direction: "in" | "out" = "out") {
  engine.send({ type: "selectRods", selection })
  engine.send({ type: "moveRods", direction })
  run(engine, seconds)
  engine.send({ type: "releaseRods" })
  return engine.snapshot()
}

describe("rod worth", () => {
  it("follows a rods object changed in place", () => {
    const rods = structuredClone(PRESETS["hot-standby"].rods) as Record<Bank, number[]>
    const allIn = rodWorth(rods)
    for (const groups of Object.values(rods)) groups.fill(100)
    expect(rodWorth(rods)).toBeCloseTo(0, 9)
    expect(allIn).toBeGreaterThan(5000)
  })
})

describe("core at the presets", () => {
  it.each([
    ["cold-shutdown", -3100],
    ["hot-standby", -4200],
  ] as const)("%s with all rods in is subcritical by about %i pcm", (preset, expected) => {
    expect(Math.abs(createEngine(preset).snapshot().reactivity - expected)).toBeLessThanOrEqual(200)
  })

  it.each(["cold-shutdown", "hot-standby"] as const)("%s rests on the source, steady", (preset) => {
    const engine = createEngine(preset)
    const start = engine.snapshot()
    expect(start.countRate).toBeGreaterThanOrEqual(10)
    expect(start.countRate).toBeLessThanOrEqual(100)
    expect(start.power).toBeGreaterThan(0)
    const later = run(engine, 600)
    expect(later.countRate).toBeCloseTo(start.countRate, 6)
    expect(later.period).toBeNull()
  })

  it("solves bank C for zero reactivity in the critical preset", () => {
    const snapshot = createEngine("critical").snapshot()
    for (const percent of snapshot.rods.C)
      expect(Math.abs((percent / 100) * 228 - 70)).toBeLessThanOrEqual(10)
    expect(Math.abs(snapshot.reactivity)).toBeLessThan(1)
    expect(snapshot.power).toBeCloseTo(0.001, 9)
    expect(snapshot.period).toBeNull()
  })

  it("climbs slowly on the source at critical, reading steady", () => {
    const engine = createEngine("critical")
    const start = engine.snapshot()
    let last = start
    for (let minute = 0; minute < 60; minute++) {
      const now = run(engine, 60)
      expect(now.power).toBeGreaterThan(last.power)
      expect(now.period).toBeNull()
      expect(Math.abs(now.reactivity - start.reactivity)).toBeLessThanOrEqual(10)
      last = now
    }
    // The rise over the hour stays below a factor of e
    expect(last.power / start.power).toBeLessThan(Math.E)
  })
})

describe("core with moving rods", () => {
  it("multiplies the source more as rods come out, and settles", () => {
    const engine = createEngine("hot-standby")
    const start = engine.snapshot()
    for (const bank of ["SA", "SB"] as const) {
      engine.send({ type: "selectRods", selection: bank })
      engine.send({ type: "moveRods", direction: "out" })
      expect(run(engine, 100).period).toBeGreaterThan(0)
      pull(engine, bank, 120)
    }
    const settled = run(engine, 1800)
    expect(settled.reactivity).toBeGreaterThan(start.reactivity)
    // Level times distance from critical stays put in a settled subcritical core
    expect(settled.countRate * -settled.reactivity).toBeCloseTo(start.countRate * -start.reactivity, -1)
    expect(settled.period).toBeNull()
  })

  it("rises on a positive period above critical and falls on a negative one below", () => {
    const engine = createEngine("critical")
    const out = pull(engine, "C", 5)
    expect(out.reactivity).toBeGreaterThan(20)
    const rising = run(engine, 60)
    expect(rising.power).toBeGreaterThan(out.power)
    expect(rising.period).toBeGreaterThan(0)
    pull(engine, "C", 30, "in")
    const falling = run(engine, 60)
    expect(falling.reactivity).toBeLessThan(0)
    expect(falling.period).toBeLessThan(0)
    expect(falling.power).toBeLessThan(rising.power)
  })
})

describe("core power", () => {
  // Pulls the sequence for a while and lets the plant settle, with the level of the steam generators held
  function settle(engine: Engine, seconds: number) {
    pull(engine, "sequence", seconds)
    return runHolding(engine, 3000)
  }

  it("heats the fuel, is counted in the energy balance, and settles where the rods put it", () => {
    const engine = createEngine("critical")
    const low = settle(engine, 6)
    expect(low.scram).toBeNull()
    expect(low.power).toBeGreaterThan(1)
    expect(low.period).toBeNull()
    expect(Math.abs(low.reactivity)).toBeLessThan(1)
    // Decay heat has not built up to its share yet, so the fuel receives less than the neutron level says
    expect(low.heat.core).toBeCloseTo(34.11 * (0.93708 * low.power + low.decayHeat), 1)
    expect(low.decayHeat).toBeGreaterThan(0)
    expect(low.heat.core).toBeLessThan(34.11 * low.power)
    expect(low.fuel).toBeGreaterThan(low.coolantAverage + 4 * low.power)
    const { added, removed, stored } = low.energy
    expect(added - removed - stored).toBeCloseTo(0, -1)
    const high = settle(engine, 3)
    expect(high.power).toBeGreaterThan(low.power + 1)
    expect(Math.abs(high.reactivity)).toBeLessThan(1)
  })
})

describe("temperature feedback", () => {
  const base = createEngine("hot-standby").snapshot()
  const at = (coolantAverage: number, fuel: number) =>
    reactivity({ rods: base.rods, coolantAverage, fuel, boron: base.boron, xenon: 0 })

  it.each([
    [50, 1.4],
    [149, 2.9],
    [232, -3.2],
    [292, -17],
  ])("has a moderator coefficient at %i °C of %d pcm/K", (celsius, expected) => {
    expect((moderator(celsius + 0.001) - moderator(celsius - 0.001)) / 0.002).toBeCloseTo(expected, 1)
  })

  it("loses reactivity to Doppler with the square root of the fuel temperature", () => {
    expect(doppler(292)).toBeCloseTo(0, 12)
    expect(doppler(850)).toBeCloseTo(-124 * (Math.sqrt(1123.15) - Math.sqrt(565.15)), 9)
  })

  it("adds both to the plant's reactivity", () => {
    expect(at(309, 850) - at(292, 292)).toBeCloseTo(moderator(309) + doppler(850), 9)
    expect(at(30, 30)).toBeLessThan(at(50, 50) + doppler(30))
  })

  it.each([
    "cold-shutdown",
    "hot-standby",
    "critical",
    "power-1",
    "power-10",
    "power-100",
  ] satisfies PresetId[])("is read from the plant state in %s", (preset) => {
    const snapshot = createEngine(preset).snapshot()
    expect(snapshot.reactivity).toBeCloseTo(reactivity(snapshot), 9)
  })

  it("follows the temperatures as pump heat warms the loop", () => {
    const engine = createEngine("cold-shutdown")
    const start = engine.snapshot()
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchPump", pump, on: true })
    const warm = run(engine, 3600)
    expect(warm.coolantAverage).toBeGreaterThan(start.coolantAverage + 5)
    expect(warm.fuel).toBeGreaterThan(start.fuel + 5)
    expect(Math.abs(warm.reactivity - start.reactivity)).toBeGreaterThan(1)
    expect(warm.reactivity).toBeCloseTo(reactivity(warm), 9)
  })
})

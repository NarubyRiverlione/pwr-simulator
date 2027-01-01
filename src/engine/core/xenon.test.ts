import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../engine.ts"
import type { Engine } from "../engine.ts"
import { createIodineXenon, steadyIodineXenon } from "./xenon.ts"

const HOUR = 3600
const CLEAN = { iodine: 0, xenon: 0 }

// Published values, read off the NRC graphs (docs/research/xenon.md, section 2)
const within10Percent = (value: number, published: number) =>
  expect(Math.abs(value / published - 1)).toBeLessThanOrEqual(0.1)

// Xenon at its highest in the first 12 hours after a trip, and the hour it is there. The first ten minutes run on the
// engine, with the module beside it on the power of each step; by then the neutron level has died away, and the module
// goes on alone in minute steps with what is left of it
function peakAfterTrip(engine: Engine) {
  const poison = createIodineXenon(engine.snapshot())
  let highest = { xenon: 0, hour: 0 }
  const look = (minute: number) => {
    if (poison.xenon() > highest.xenon) highest = { xenon: poison.xenon(), hour: minute / 60 }
  }
  let level = 0
  for (let minute = 1; minute <= 10; minute++) {
    for (let i = 0; i < 60 / STEP_SECONDS; i++) {
      engine.step()
      level = engine.snapshot().power / 100
      poison.step(level, STEP_SECONDS)
    }
    look(minute)
  }
  const { iodine, xenon } = engine.snapshot()
  expect(poison.iodine()).toBeCloseTo(iodine, 6)
  expect(poison.xenon()).toBeCloseTo(xenon, 6)
  expect(level).toBeLessThan(1e-4)
  for (let minute = 11; minute <= 12 * 60; minute++) {
    poison.step(level, 60)
    look(minute)
  }
  return highest
}

describe("iodine and xenon", () => {
  it.each([
    [0.1, 940],
    [0.3, 1900],
    [0.5, 2400],
    [1, 2850],
  ])("settle at a power of %f to about %i pcm of xenon", (level, published) => {
    const poison = createIodineXenon(CLEAN)
    for (let minute = 0; minute < 200 * 60; minute++) poison.step(level, 60)
    within10Percent(poison.xenon(), published)
    expect(poison.xenon()).toBeCloseTo(steadyIodineXenon(level).xenon, 1)
    expect(poison.iodine()).toBeCloseTo(steadyIodineXenon(level).iodine, 1)
  })

  it("peaks after a scram from full power", () => {
    const engine = createEngine("power-100")
    engine.send({ type: "scram" })
    const { xenon, hour } = peakAfterTrip(engine)
    within10Percent(xenon, 5030)
    within10Percent(hour, 8.5)
  })

  // A shut down reactor with the iodine and xenon of a long run is a trip from that power
  it.each([
    [0.8, 4250],
    [0.5, 3040],
  ])("peaks after a trip from a power of %f at about %i pcm", (level, published) => {
    const engine = createEngine()
    engine.send({ type: "loadPreset", preset: "hot-standby", iodineXenon: steadyIodineXenon(level) })
    within10Percent(peakAfterTrip(engine).xenon, published)
  })
})

describe("presets and xenon", () => {
  const loaded = (preset: "power-1" | "power-10" | "power-100", clean = false) => {
    const engine = createEngine()
    engine.send({ type: "loadPreset", preset, ...(clean && { iodineXenon: CLEAN }) })
    return engine
  }

  it.each(["cold-shutdown", "hot-standby", "critical"] as const)("%s is clean", (preset) => {
    expect(createEngine(preset).snapshot()).toMatchObject(CLEAN)
  })

  it.each([
    ["power-1", 0.01, 10],
    ["power-10", 0.1, 80],
    ["power-100", 1, 250],
  ] as const)("%s has its steady xenon and about %f less boron to balance it", (preset, level, less) => {
    const poisoned = loaded(preset).snapshot()
    const clean = loaded(preset, true).snapshot()
    // On the turbine the reactor makes what its full load takes, a few hundredths under 100 %
    expect(poisoned.power / 100).toBeCloseTo(level, 3)
    expect(poisoned).toMatchObject(steadyIodineXenon(poisoned.power / 100))
    expect(clean).toMatchObject(CLEAN)
    expect(Math.abs(clean.boron - 825)).toBeLessThan(1)
    expect(Math.abs(clean.boron - poisoned.boron - less)).toBeLessThanOrEqual(less * 0.05 + 1)
    expect(poisoned.rods).toEqual(clean.rods)
    expect(Math.abs(clean.reactivity)).toBeLessThan(1e-6)
  })

  it.each(["power-1", "power-10", "power-100"] as const)("%s holds its power with its xenon", (preset) => {
    const engine = loaded(preset)
    const start = engine.snapshot()
    for (let i = 0; i < 600 / STEP_SECONDS; i++) engine.step()
    const later = engine.snapshot()
    expect(later.power / start.power).toBeCloseTo(1, 3)
    expect(later.xenon).toBeCloseTo(start.xenon, 0)
    expect(Math.abs(later.reactivity)).toBeLessThan(1)
  })

  it("builds up from a clean start at power", () => {
    const engine = loaded("power-10", true)
    for (let i = 0; i < HOUR / STEP_SECONDS; i++) engine.step()
    expect(engine.snapshot().xenon).toBeGreaterThan(0)
  })
})

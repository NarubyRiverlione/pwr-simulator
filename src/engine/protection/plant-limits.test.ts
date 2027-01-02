import { describe, expect, it } from "vitest"
import { createEngine } from "../engine.ts"
import type { Engine } from "../engine.ts"
import { saturationTemperature } from "../water/index.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

describe("margin to boiling", () => {
  it.each(["cold-shutdown", "hot-standby", "critical"] as const)(
    "in %s is saturation less outlet",
    (preset) => {
      const { marginToBoiling, pressure, hotLeg } = createEngine(preset).snapshot()
      // The presets are at rest, so the outlet is as warm as the hot leg
      expect(marginToBoiling).toBeCloseTo(saturationTemperature(pressure) - hotLeg, 0)
    },
  )
})

describe("pressure low in the plant", () => {
  it("is alarmed when the pressure sags from working pressure, without a scram below 10 % power", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "switchPressureControl", on: false })
    let snapshot = engine.snapshot()
    for (let hour = 0; hour < 30 && snapshot.pressure >= 149; hour++) snapshot = run(engine, 3600)
    expect(snapshot.alarms.map(({ id }) => id)).toContain("pressure-low")
    expect(snapshot.scram).toBeNull()
  })

  it("is not alarmed in cold shutdown with control off", () => {
    const engine = createEngine("cold-shutdown")
    engine.send({ type: "switchPressureControl", on: false })
    // Only the two it starts with, on the low steam generator level
    const alarms = run(engine, 3600).alarms.map(({ id }) => id)
    expect(alarms).toEqual(["scram", "steam-generator-low"])
  })
})

describe("flow low in the plant", () => {
  it("is neither alarmed nor scrammed below 10 % power", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "switchPump", pump: 0, on: false })
    expect(run(engine, 120)).toMatchObject({ scram: null, alarms: [] })
  })
})

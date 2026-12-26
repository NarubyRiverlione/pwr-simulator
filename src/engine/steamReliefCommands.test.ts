import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
}
const manual = (engine: Engine) => engine.send({ type: "setSteamReliefMode", mode: "manual" })
const open = (engine: Engine, percent: number, held?: boolean) =>
  engine.send({ type: "setSteamReliefOpening", percent, ...(held === undefined ? {} : { held }) })
const texts = (engine: Engine) => engine.snapshot().log.map((entry) => entry.text)

describe("steam relief valve by hand", () => {
  it("cools the plant when opened below 78.6 bar, with the alarm of an open valve", () => {
    const engine = createEngine("hot-standby")
    const before = engine.snapshot()
    expect(before.steamPressure).toBeLessThan(78.6)
    manual(engine)
    expect(open(engine, 20)).toEqual({ ok: true })
    run(engine, 600)
    const after = engine.snapshot()
    expect(after.steamReliefValveOpening).toBeCloseTo(20, 9)
    expect(after.steamPressure).toBeLessThan(before.steamPressure - 5)
    expect(after.coolantAverage).toBeLessThan(before.coolantAverage - 5)
    expect(texts(engine)).toContain("Alarm: Steam relief valve open")
  })

  it("keeps the opening it had to manual, and follows the pressure again at once in automatic", () => {
    const engine = createEngine("power-10")
    // With the bypass shut by hand the pressure rises to the relief valves
    engine.send({ type: "setBypassMode", mode: "manual" })
    engine.send({ type: "setBypassOpening", percent: 0 })
    let seconds = 0
    while (engine.snapshot().steamReliefValveOpening === 0 && seconds++ < 600) run(engine, 1)
    const { steamReliefValveOpening, steamPressure } = engine.snapshot()
    expect(steamReliefValveOpening).toBeGreaterThan(0)
    manual(engine)
    expect(engine.snapshot().steamReliefValveOpening).toBe(steamReliefValveOpening)
    open(engine, 100)
    run(engine, 120)
    expect(engine.snapshot().steamPressure).toBeLessThan(steamPressure)
    expect(engine.snapshot().steamReliefValveOpening).toBe(100)
    engine.send({ type: "setSteamReliefMode", mode: "automatic" })
    expect(engine.snapshot()).toMatchObject({
      steamReliefValveMode: "automatic",
      steamReliefValveOpening: 0,
    })
  })

  it("is not shut off without cooling water or on a cold coolant", () => {
    const engine = createEngine("cold-shutdown")
    manual(engine)
    expect(open(engine, 50)).toEqual({ ok: true })
    engine.step()
    expect(engine.snapshot()).toMatchObject({ bypassMaxOpening: 0, steamReliefValveOpening: 50 })
  })

  it("lets no steam out of a cold plant, with the lamp and the alarm of an open valve", () => {
    const engine = createEngine("cold-shutdown")
    const shut = createEngine("cold-shutdown")
    manual(engine)
    open(engine, 100)
    run(engine, 600)
    run(shut, 600)
    const after = engine.snapshot()
    expect(after.steamFlow).toBe(0)
    expect(after.steamPressure).toBeCloseTo(shut.snapshot().steamPressure, 9)
    expect(after.steamReliefValveOpening).toBe(100)
    expect(texts(engine)).toContain("Alarm: Steam relief valve open")
  })

  it("logs the mode and one entry for a turn of the knob", () => {
    const engine = createEngine("hot-standby")
    manual(engine)
    manual(engine)
    open(engine, 10, true)
    run(engine, 2)
    open(engine, 30, true)
    expect(engine.send({ type: "releaseSteamReliefKnob" })).toEqual({ ok: true })
    expect(texts(engine).filter((text) => text.startsWith("Steam relief"))).toEqual([
      "Steam relief valve manual",
      "Steam relief opening set to 30 %",
    ])
  })

  it("refuses an opening in automatic or out of range, with the reason on the status", () => {
    const engine = createEngine("hot-standby")
    const automatic = "Steam relief opening refused: the valve is in automatic"
    expect(open(engine, 10)).toEqual({ ok: false, reason: automatic })
    expect(engine.snapshot().status).toContain(automatic)
    manual(engine)
    const range = "Steam relief opening refused: not from 0 to 100 %"
    for (const percent of [-1, 101, Number.NaN])
      expect(open(engine, percent)).toEqual({ ok: false, reason: range })
    expect(engine.snapshot().steamReliefValveOpening).toBe(0)
  })

  it.each(["cold-shutdown", "hot-standby", "power-1", "power-10", "power-100"] as const)(
    "starts in automatic in preset %s, also after it was in manual",
    (preset) => {
      const engine = createEngine(preset)
      expect(engine.snapshot().steamReliefValveMode).toBe("automatic")
      manual(engine)
      engine.send({ type: "loadPreset", preset })
      expect(engine.snapshot().steamReliefValveMode).toBe("automatic")
    },
  )
})

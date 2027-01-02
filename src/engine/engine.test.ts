import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Command } from "./engine.ts"

describe("engine", () => {
  it("opens at 1× in cold shutdown, quietly tripped on the low steam generator level", () => {
    expect(createEngine().snapshot()).toMatchObject({
      preset: "cold-shutdown",
      speed: 1,
      plantTime: 0,
      log: [{ time: 0, kind: "action", text: "Reactor tripped at start: steam generator level low" }],
      scram: "steam generator level low",
      alarms: [
        { id: "scram", state: "acknowledged", cause: "steam generator level low" },
        { id: "steam-generator-low", state: "acknowledged" },
      ],
      coolantAverage: 50,
      pressure: 26,
      pumps: [false, false, false, false],
      residualHeatRemoval: true,
      pressureControl: true,
      decayHeat: 0,
    })
  })

  it("advances plant time by one step per call without drifting", () => {
    const engine = createEngine()
    engine.step()
    expect(engine.snapshot().plantTime).toBeCloseTo(STEP_SECONDS, 12)
    for (let i = 1; i < 36_000; i++) engine.step()
    expect(engine.snapshot().plantTime).toBeCloseTo(3600, 9)
  })

  it.each([
    ["hot-standby", 0, 0],
    ["critical", 100, (72 / 228) * 100],
  ] as const)("loads %s hot, at pressure, with the pumps running", (preset, shutdown, bankC) => {
    const engine = createEngine()
    engine.send({ type: "loadPreset", preset })
    const snapshot = engine.snapshot()
    expect(snapshot).toMatchObject({ pressure: 155, residualHeatRemoval: false })
    // As far above the steam generator's temperature as passes the pump heat on
    expect(snapshot.coolantAverage).toBeCloseTo(291.8, 1)
    expect(snapshot.pumps).toEqual([true, true, true, true])
    expect(snapshot.rods.SA).toEqual([shutdown, shutdown])
    for (const group of snapshot.rods.C) expect(group).toBeCloseTo(bankC, 1)
  })

  it("replaces the plant, clears the log and returns to 1× when a preset is loaded", () => {
    const engine = createEngine()
    engine.send({ type: "setSpeed", speed: 60 })
    engine.step()
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    expect(engine.snapshot()).toMatchObject({ preset: "hot-standby", speed: 1, plantTime: 0, alarms: [] })
    expect(engine.snapshot().log).toEqual([{ time: 0, kind: "action", text: "Loaded preset: Hot standby" }])
  })

  it("logs actions with their plant time", () => {
    const engine = createEngine()
    engine.send({ type: "setSpeed", speed: 10 })
    for (let i = 0; i < 50; i++) engine.step()
    engine.send({ type: "setRodSpeed", fast: true })
    expect(engine.snapshot().log.map(({ time, text }) => [time, text])).toEqual([
      [0, "Reactor tripped at start: steam generator level low"],
      [5, "Rod speed fast, 10×"],
    ])
  })

  it("logs no pause or playback speed change", () => {
    const engine = createEngine()
    const { log } = engine.snapshot()
    for (const speed of [10, 0, 300, 1] as const) {
      expect(engine.send({ type: "setSpeed", speed })).toEqual({ ok: true })
      expect(engine.snapshot().speed).toBe(speed)
    }
    expect(engine.snapshot().log).toEqual(log)
  })

  it.each([
    { type: "setSpeed", speed: 5 },
    { type: "loadPreset", preset: "meltdown" },
    { type: "loadPreset", preset: "toString" },
    { type: "openValve" },
  ])("changes nothing when it refuses $type", (command) => {
    const engine = createEngine()
    engine.send({ type: "setSpeed", speed: 10 })
    engine.step()
    const before = engine.snapshot()
    expect(engine.send(command as unknown as Command)).toMatchObject({ ok: false })
    expect(engine.snapshot()).toEqual(before)
  })

  it("gives out copies", () => {
    const engine = createEngine()
    const snapshot = engine.snapshot()
    ;(snapshot.pumps as boolean[])[0] = true
    expect(engine.snapshot().pumps[0]).toBe(false)
  })

  it("refuses an unknown command and changes nothing", () => {
    const engine = createEngine()
    const before = engine.snapshot()
    const result = engine.send({ type: "openBypass" } as unknown as Command)
    expect(result).toEqual({ ok: false, reason: "Unknown command" })
    expect(engine.snapshot()).toEqual(before)
  })
})

describe("power presets", () => {
  it.each([
    ["power-1", 1],
    ["power-10", 10],
    ["power-100", 100],
  ] as const)("%s opens critical and steady at %i %%", opensSteady)

  it("power-100 starts on the turbine at full load, with the reheater on and the bypass shut", () => {
    const snapshot = createEngine("power-100").snapshot()
    expect(snapshot).toMatchObject({
      turbineTripped: false,
      breakerClosed: true,
      loadSetpoint: 100,
      rotorSpeed: 3000,
      synchroscopePhase: 0,
      reheaterSteam: true,
      bypassMode: "automatic",
      bypassSignal: "temperature",
      bypassOpening: 0,
      condensatePumps: [true, true, false],
      feedPumps: [true, true],
      startUpFeedSwitch: "standby",
    })
    expect(snapshot.turbineLoad).toBeCloseTo(100, 9)
    expect(snapshot.coolantAverage).toBeCloseTo(snapshot.referenceTemperature, 9)
    expect(snapshot.steamPressure).toBeCloseTo(70.35, 1)
    expect(snapshot.electricalOutput).toBeCloseTo(1216, -1)
    expect(snapshot.deltaT).toBeCloseTo(33.8, 1)
  })

  it("power-100 moves nothing in its first minute, and warns only of the cold shutdown margin", () => {
    const engine = createEngine("power-100")
    const start = engine.snapshot()
    for (let i = 0; i < 600; i++) engine.step()
    const later = engine.snapshot()
    const values = [
      "steamPressure",
      "turbineLoad",
      "turbineValveOpening",
      "electricalOutput",
      "reheaterFlow",
      "feedwaterTemperature",
      "condenserPressure",
      "steamGeneratorLevel",
      "deaeratorLevel",
      "hotwellLevel",
      "lubeOilPressure",
      "jackingOilPressure",
      "synchroscopePhase",
      "rotorSpeed",
    ] as const
    for (const value of values) expect(later[value], value).toBeCloseTo(start[value], 3)
    expect(later.alarms.map(({ id }) => id)).toEqual(["cold-margin-low"])
    expect(later.log.filter(({ kind }) => kind === "action")).toEqual([])
  })

  function opensSteady(preset: "power-1" | "power-10" | "power-100", power: number) {
    const engine = createEngine(preset)
    const start = engine.snapshot()
    for (let i = 0; i < 600; i++) engine.step()
    const later = engine.snapshot()
    expect(Math.abs(start.reactivity)).toBeLessThan(0.5)
    expect(later.power / power).toBeCloseTo(1, 3)
    expect(later.decayHeat / start.decayHeat).toBeCloseTo(1, 3)
    expect(later.coolantAverage).toBeCloseTo(start.coolantAverage, 2)
    expect(later.pressure).toBeCloseTo(155, 2)
  }
})

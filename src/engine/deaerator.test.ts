import { describe, expect, it } from "vitest"
import { createDeaerator, DEAERATOR_VALVE_FLOW, DEAERATOR_VOLUME } from "./deaerator.ts"
import { createEngine } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
import { PRESET_NAMES } from "./presets.ts"
import type { PresetId } from "./presets.ts"
import type { AlarmId } from "./protection/alarms.ts"

const FULL = DEAERATOR_VOLUME * 1000
const at = (percent: number) => (percent / 100) * FULL
const PLENTY = 10_000

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

const warnings = ({ alarms }: Snapshot) =>
  alarms.filter(({ id }) => id.startsWith("deaerator")).map(({ id }) => id)

const valve = (engine: Engine, position: "auto" | "open" | "shut") =>
  engine.send({ type: "switchDeaeratorValve", position })

describe("deaerator", () => {
  it("is a tank of 500 m³ that starts at 50 %", () => {
    expect(createDeaerator(20).readout()).toEqual({
      deaeratorLevel: 50,
      deaeratorWater: 250_000,
      deaeratorFlow: 0,
      deaeratorSwitch: "auto",
    })
  })

  it.each([
    // Percent of level and kg/s drawn, against the kg/s the valve lets in
    [50, 0, 0],
    [50, 500, 500],
    [45, 0, DEAERATOR_VALVE_FLOW / 2],
    [40, 0, DEAERATOR_VALVE_FLOW],
    [55, 1908, 1908 - DEAERATOR_VALVE_FLOW / 2],
    [70, 500, 0],
  ])("lets in, in automatic at %f %% with %f kg/s drawn, %f kg/s", (level, drawn, flow) => {
    expect(createDeaerator(20, at(level)).admits(drawn, PLENTY, 0.1)).toBeCloseTo(flow, 6)
  })

  it("lets the whole flow in on OPEN and nothing on SHUT, but never more than there is to be had", () => {
    const deaerator = createDeaerator(20)
    deaerator.switchValve("open")
    expect(deaerator.position()).toBe("open")
    expect(deaerator.admits(0, PLENTY, 0.1)).toBe(DEAERATOR_VALVE_FLOW)
    expect(deaerator.admits(0, 120, 0.1)).toBe(120)
    deaerator.switchValve("shut")
    expect(deaerator.admits(500, PLENTY, 0.1)).toBe(0)
    expect(deaerator.available(PLENTY, 0.1)).toBe(2_500_000)
  })

  it("takes no more than is drawn once full, also on OPEN", () => {
    const deaerator = createDeaerator(20, FULL)
    deaerator.switchValve("open")
    expect(deaerator.admits(0, PLENTY, 0.1)).toBe(0)
    expect(deaerator.admits(100, PLENTY, 0.1)).toBeCloseTo(100, 6)
  })

  it("gives the feedwater nothing once empty, but what comes in", () => {
    const empty = createDeaerator(20, 0)
    expect(empty.available(0, 0.1)).toBe(0)
    expect(empty.available(5000, 0.1)).toBe(DEAERATOR_VALVE_FLOW)
    empty.step(0, 30, 0, 0.1)
    expect(empty.readout().deaeratorLevel).toBe(0)
    expect(empty.temperature()).toBe(20)
  })

  it("mixes its temperature from what comes in, and holds the heat of its water", () => {
    const deaerator = createDeaerator(40, 1000)
    deaerator.step(1000, 20, 500, 1)
    expect(deaerator.temperature()).toBe(30)
    expect(deaerator.readout()).toMatchObject({ deaeratorWater: 1500, deaeratorFlow: 1000 })
    expect(deaerator.heat()).toBeCloseTo((1500 * 4.19 * 30) / 1000, 9)
  })
})

describe("deaerator in the engine", () => {
  it.each(Object.keys(PRESET_NAMES) as PresetId[])(
    "starts %s at 50 %% with what goes out coming in, and no warning",
    (preset) => {
      const engine = createEngine(preset)
      expect(engine.snapshot().deaeratorLevel).toBe(50)
      const snapshot = run(engine, 1)
      const { deaeratorFlow, feedwaterFlow, deaeratorLevel } = snapshot
      expect(deaeratorFlow).toBeCloseTo(feedwaterFlow, 6)
      expect(deaeratorLevel).toBeCloseTo(50, 6)
      expect(warnings(snapshot)).toEqual([])
    },
  )

  // At full load the hotwell runs low after five minutes, as the bypass cannot take all the steam
  it.each([
    ["power-1", 600],
    ["power-10", 600],
    ["power-100", 300],
  ] as const)("is held around 50 %% in automatic at %s for %i s", (preset, seconds) => {
    const engine = createEngine(preset)
    for (let second = 0; second < seconds; second += 10)
      expect(Math.abs(run(engine, 10).deaeratorLevel - 50)).toBeLessThan(1)
  })

  it("is filled again to 50 % after the valve was shut", () => {
    const engine = createEngine("power-10")
    valve(engine, "shut")
    expect(run(engine, 600).deaeratorLevel).toBeLessThan(35)
    valve(engine, "auto")
    expect(run(engine, 300).deaeratorLevel).toBeCloseTo(50, 1)
  })

  it("logs a change of the switch only", () => {
    const engine = createEngine("power-10")
    for (const position of ["auto", "open", "open", "shut"] as const)
      expect(valve(engine, position)).toEqual({ ok: true })
    expect(engine.snapshot().log.map(({ text }) => text)).toEqual([
      "Deaerator valve switched to OPEN",
      "Deaerator valve switched to SHUT",
    ])
  })

  it.each([
    ["shut", "deaerator-low", 29, 30, "Deaerator level low"],
    ["open", "deaerator-high", 70, 71, "Deaerator level high"],
  ] as const)(
    "warns with the valve %s, logs it and drops the playback speed",
    (position, id: AlarmId, from, to, name) => {
      const engine = createEngine("power-10")
      valve(engine, position)
      engine.send({ type: "setSpeed", speed: 60 })
      let snapshot = engine.snapshot()
      while (!warnings(snapshot).includes(id) && snapshot.plantTime < 1200) snapshot = run(engine, 1)
      expect(warnings(snapshot)).toEqual([id])
      expect(snapshot.deaeratorLevel).toBeGreaterThan(from)
      expect(snapshot.deaeratorLevel).toBeLessThan(to)
      expect(snapshot.speed).toBe(1)
      expect(snapshot.log.map(({ text }) => text)).toContain(`Alarm: ${name}`)
    },
  )

  it("counts the feedwater heating from its own water", () => {
    const engine = createEngine("power-10")
    // Cold makeup into the hotwell reaches the deaerator only slowly
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "open" })
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "open" })
    valve(engine, "shut")
    const before = run(engine, 1)
    const later = run(engine, 120)
    expect(later.feedwaterHeating).toBeCloseTo(before.feedwaterHeating, 0)
  })
})

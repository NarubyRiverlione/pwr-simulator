import { describe, expect, it } from "vitest"
import { runHolding } from "../../sim/operators.ts"
import { createEngine } from "./engine.ts"
import type { Engine, Snapshot } from "./engine.ts"
import { createHotwell, HOTWELL_VOLUME, TANK_TEMPERATURE, TANK_VOLUME, VALVE_FLOW } from "./hotwell.ts"
import type { Start } from "./hotwell.ts"
import { PRESET_NAMES } from "./presets.ts"
import type { PresetId } from "./presets.ts"
import type { AlarmId } from "./protection/alarms.ts"

const FULL = HOTWELL_VOLUME * 1000
const TANK = TANK_VOLUME * 1000
const at = (percent: number) => (percent / 100) * FULL

// One second with nothing condensed, drawn or let out, unless given
function stepped(start: Start, { condensed = 0, feedwater = 0, released = 0 } = {}) {
  const hotwell = createHotwell(30, start)
  hotwell.step(condensed, 30, feedwater, released, 1)
  return hotwell
}

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

const total = ({ steamWater, condensate, deaeratorWater }: Snapshot) =>
  steamWater.held + deaeratorWater + condensate.hotwell + condensate.tank + condensate.lost

describe("hotwell and condensate storage tank", () => {
  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10", "power-100"] as const)(
    "starts %s with the hotwell at 50 % and the tank full, both valves in automatic",
    (preset) => {
      expect(createEngine(preset).snapshot()).toMatchObject({
        hotwellLevel: 50,
        tankContent: 1700,
        makeupSwitch: "auto",
        rejectSwitch: "auto",
        makeupFlow: 0,
        rejectFlow: 0,
      })
    },
  )

  it.each([
    [50, 0],
    [44, 0],
    [30.5, 150],
    [17, 300],
    [5, 300],
  ])("makes up in automatic at %f %% with %f kg/s", (level, flow) => {
    const { makeupFlow, rejectFlow } = stepped({ hotwell: at(level), tank: TANK / 2 }).readout()
    expect(makeupFlow).toBeCloseTo(flow, 6)
    expect(rejectFlow).toBe(0)
  })

  it.each([
    [58, 0],
    [70.5, 150],
    [83, 300],
    [95, 300],
  ])("rejects in automatic at %f %% with %f kg/s", (level, flow) => {
    const { rejectFlow, makeupFlow } = stepped({ hotwell: at(level), tank: TANK / 2 }).readout()
    expect(rejectFlow).toBeCloseTo(flow, 6)
    expect(makeupFlow).toBe(0)
  })

  it("passes the whole flow open and nothing shut, at any level", () => {
    const hotwell = createHotwell(30, { hotwell: at(50), tank: TANK / 2 })
    hotwell.switchValve("makeup", "open")
    hotwell.step(0, 30, 0, 0, 1)
    expect(hotwell.readout()).toMatchObject({ makeupFlow: VALVE_FLOW, rejectFlow: 0 })
    hotwell.switchValve("makeup", "shut")
    hotwell.switchValve("reject", "open")
    hotwell.step(0, 30, 0, 0, 1)
    expect(hotwell.readout()).toMatchObject({ makeupFlow: 0, rejectFlow: VALVE_FLOW })
    expect(hotwell.position("reject")).toBe("open")
  })

  it.each([
    [1000, 300],
    [120, 120],
    [0, 0],
    [-5, 0],
  ])("rejects no more than the %f kg/s the condensate pumps have left: %f kg/s", (spare, flow) => {
    const hotwell = createHotwell(30, { hotwell: at(95), tank: TANK / 2 })
    hotwell.step(0, 30, 0, 0, 1, spare)
    expect(hotwell.readout().rejectFlow).toBeCloseTo(flow, 6)
  })

  it.each([
    ["a full hotwell", "makeup", { hotwell: FULL, tank: TANK / 2 }],
    ["an empty tank", "makeup", { hotwell: at(10), tank: 0 }],
    ["a full tank", "reject", { hotwell: at(90), tank: TANK }],
    ["an empty hotwell", "reject", { hotwell: 0, tank: TANK / 2 }],
  ] as const)("passes nothing with %s, also with the switch on OPEN", (_, valve, start) => {
    const hotwell = createHotwell(30, start)
    hotwell.switchValve(valve === "makeup" ? "reject" : "makeup", "shut")
    hotwell.switchValve(valve, "open")
    hotwell.step(0, 30, 0, 0, 1)
    expect(hotwell.readout()).toMatchObject({ makeupFlow: 0, rejectFlow: 0 })
  })

  it("tops a full hotwell up with what is drawn from it, and exchanges with a full tank", () => {
    const hotwell = createHotwell(30, { hotwell: FULL, tank: TANK / 2 })
    hotwell.switchValve("makeup", "open")
    hotwell.switchValve("reject", "shut")
    hotwell.step(0, 30, 100, 0, 1)
    expect(hotwell.readout()).toMatchObject({ makeupFlow: 100, hotwellLevel: 100 })
    const both = createHotwell(30, { hotwell: FULL, tank: TANK })
    both.switchValve("makeup", "open")
    both.switchValve("reject", "open")
    both.step(0, 30, 0, 0, 1)
    expect(both.readout()).toMatchObject({
      makeupFlow: 300,
      rejectFlow: 300,
      hotwellLevel: 100,
      tankContent: 1700,
    })
  })

  it("offers the feedwater no more than what it holds and what comes in", () => {
    const empty = createHotwell(30, { hotwell: 0, tank: 0 })
    expect(empty.available(0, 0.1)).toBe(0)
    expect(empty.available(5, 0.1)).toBe(50)
    expect(createHotwell(30, { hotwell: 0 }).available(0, 0.1)).toBeCloseTo(300, 9)
    expect(createHotwell(30, { hotwell: 0, tank: 10 }).available(0, 0.1)).toBeCloseTo(100, 9)
  })

  it("never goes below empty, drawing all that comes in before reject", () => {
    const hotwell = createHotwell(30, { hotwell: 0, tank: 0 })
    hotwell.switchValve("reject", "open")
    for (let i = 0; i < 100; i++) {
      const supply = hotwell.available(7.3, 0.1)
      hotwell.step(7.3, 30, supply, 0, 0.1)
      expect(hotwell.readout()).toMatchObject({ hotwellLevel: 0, rejectFlow: 0 })
    }
  })

  it("mixes its temperature from the condensate and the makeup", () => {
    const hotwell = createHotwell(40, { hotwell: 1000, tank: TANK })
    hotwell.step(1000, 20, 0, 0, 1)
    // 1000 kg at 40 °C, 1000 at 20 and 300 of makeup at that of the tank
    expect(hotwell.temperature()).toBeCloseTo((40_000 + 20_000 + 300 * TANK_TEMPERATURE) / 2300, 9)
    const before = hotwell.temperature()
    hotwell.switchValve("makeup", "shut")
    hotwell.step(0, 30, 500, 0, 1)
    expect(hotwell.temperature()).toBe(before)
  })
})

describe("hotwell in the engine", () => {
  it("takes the condensate of the bypass steam and gives the feedwater", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "shut" })
    const start = engine.snapshot()
    const later = run(engine, 600)
    expect(later.steamWater.fed).toBeGreaterThan(80_000)
    expect(total(later)).toBeCloseTo(total(start), 2)
    expect(later.condensate.lost).toBe(0)
    expect(later.hotwellLevel).toBeCloseTo(50, 0)
  })

  it("counts the steam of the relief valves as lost", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "setSteamReliefMode", mode: "manual" })
    engine.send({ type: "setSteamReliefOpening", percent: 100 })
    const start = engine.snapshot()
    const later = run(engine, 120)
    expect(later.condensate.lost).toBeGreaterThan(10_000)
    expect(total(later)).toBeCloseTo(total(start), 2)
  })

  it("logs a change of a switch only, and nothing when a valve moves by itself", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "auto" })
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "open" })
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "shut" })
    expect(engine.snapshot().log.map((entry) => entry.text)).toEqual([
      "Makeup valve switched to OPEN",
      "Reject valve switched to SHUT",
    ])
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "auto" })
    const later = run(engine, 3600)
    expect(later.log.filter((entry) => entry.kind === "action")).toHaveLength(3)
    // Makeup open fills the hotwell, and reject in automatic takes it back
    expect(later.rejectFlow).toBeGreaterThan(0)
  }, 30_000)
})

const WARNINGS = ["hotwell-low", "hotwell-high", "tank-low"]
const warnings = ({ alarms }: Snapshot) =>
  alarms.filter(({ id }) => WARNINGS.includes(id)).map(({ id }) => id)

describe("hotwell and storage tank warnings", () => {
  it.each(Object.keys(PRESET_NAMES) as PresetId[])("are off in the preset %s", (preset) => {
    const engine = createEngine(preset)
    expect(warnings(engine.snapshot())).toEqual([])
    expect(warnings(run(engine, 60))).toEqual([])
  })

  // Without a condenser and with the relief valves fully open the steam is lost, and the hotwell feeds the loss
  const letOut = () => {
    const engine = createEngine("power-10")
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchCoolingWaterPump", pump, on: false })
    engine.send({ type: "setSteamReliefMode", mode: "manual" })
    engine.send({ type: "setSteamReliefOpening", percent: 100 })
    return engine
  }
  const untilWarned = (engine: Engine, id: AlarmId) => {
    let snapshot = engine.snapshot()
    while (
      !snapshot.alarms.some((alarm) => alarm.id === id) &&
      snapshot.plantTime < 7200 &&
      snapshot.end === null
    )
      snapshot = runHolding(engine, 1)
    return snapshot
  }

  it("warns of a low hotwell, logs it and drops the playback speed", () => {
    const engine = letOut()
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "shut" })
    untilWarned(engine, "steam-relief-open")
    engine.send({ type: "setSpeed", speed: 60 })
    const low = untilWarned(engine, "hotwell-low")
    expect(low.hotwellLevel).toBeLessThan(30)
    expect(low.hotwellLevel).toBeGreaterThan(29)
    expect(low.speed).toBe(1)
    expect(low.log.map((entry) => entry.text)).toContain("Alarm: Hotwell level low")
  })

  it("warns of a high hotwell", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "open" })
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "shut" })
    // 20 % of 602 m³ at 300 kg/s is 401 s
    expect(warnings(run(engine, 390))).toEqual([])
    expect(warnings(run(engine, 20))).toEqual(["hotwell-high"])
  })

  it("warns of a low storage tank while the relief valves let steam out", () => {
    const low = untilWarned(letOut(), "tank-low")
    expect(warnings(low)).toContain("tank-low")
    expect(low.tankContent).toBeLessThan(901)
    expect(low.log.map((entry) => entry.text)).toContain("Alarm: Storage tank low")
  }, 60_000)
})

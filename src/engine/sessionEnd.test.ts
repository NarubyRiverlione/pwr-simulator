import { describe, expect, it } from "vitest"
import { createClock } from "./clock.ts"
import { createEngine, PLAYBACK_SPEEDS } from "./engine.ts"
import type { Command, Engine } from "./engine.ts"
import { formatLimitValue, reachedLimit } from "./sessionEnd.ts"

const SAFE = {
  coolantOutlet: 320,
  marginToBoiling: 25,
  fuel: 600,
  pressure: 155,
  steamGeneratorWater: 180_000,
}
const REFUSED = { ok: false, reason: "Refused: the session has ended" }

describe("session limits", () => {
  it("lets a session run short of every limit", () => {
    expect(reachedLimit(SAFE)).toBeNull()
  })

  it.each([
    ["boiling", { marginToBoiling: 0.001 }, { marginToBoiling: 0 }, 320],
    ["fuel", { fuel: 1399.999 }, { fuel: 1400 }, 1400],
    ["pressure", { pressure: 189.999 }, { pressure: 190 }, 190],
    ["dry", { steamGeneratorWater: 55_000 }, { steamGeneratorWater: 54_999 }, 54.999],
  ] as const)("ends on %s at the limit, not just under it", (limit, under, at, value) => {
    expect(reachedLimit({ ...SAFE, ...under })).toBeNull()
    expect(reachedLimit({ ...SAFE, ...at })).toEqual({ limit, value })
  })

  it("names boiling first", () => {
    expect(reachedLimit({ ...SAFE, marginToBoiling: -1, fuel: 1500, pressure: 200 })?.limit).toBe("boiling")
  })

  it("writes pressure and water with a decimal and temperatures whole", () => {
    expect(formatLimitValue("pressure", 190.04)).toBe("190.0 bar")
    expect(formatLimitValue("fuel", 1400.4)).toBe("1400 °C")
    expect(formatLimitValue("dry", 54.96)).toBe("55.0 t of water left")
  })
})

// Hot standby with pressure control off: pressure sags until the hot coolant boils, some six hours on
function boiled(): Engine {
  const engine = createEngine("hot-standby")
  engine.send({ type: "switchPressureControl", on: false })
  for (let i = 0; i < 300_000; i++) engine.step()
  return engine
}

describe("the end of a session in the engine", () => {
  const engine = boiled()
  const frozen = engine.snapshot()

  it("ends with the limit, the plant time and the value, last in the log", () => {
    const { end, plantTime, marginToBoiling } = frozen
    expect(end?.limit).toBe("boiling")
    expect(end?.time).toBe(plantTime)
    expect(end?.value).toBeCloseTo(291.5, 0)
    expect(marginToBoiling).toBeLessThanOrEqual(0)
    expect(frozen.log[frozen.log.length - 1]).toEqual({
      time: plantTime,
      kind: "end",
      text: "Session ended: Coolant boiling at the core outlet, 292 °C",
    })
  })

  it("stays frozen when stepped directly and through the clock at every speed", () => {
    engine.step()
    expect(engine.snapshot()).toEqual(frozen)
    const clock = createClock(engine)
    clock.advance(60)
    expect(engine.snapshot()).toEqual(frozen)
  })

  it.each<Command>([
    ...PLAYBACK_SPEEDS.map((speed) => ({ type: "setSpeed", speed }) as const),
    { type: "selectRods", selection: "SA" },
    { type: "moveRods", direction: "out" },
    { type: "releaseRods" },
    { type: "setRodSpeed", fast: true },
    { type: "setRodLatch", on: true },
    { type: "stopRods" },
    { type: "switchPump", pump: 0, on: false },
    { type: "switchResidualHeatRemoval", on: true },
    { type: "switchPressureControl", on: true },
    { type: "scram" },
    { type: "resetScram" },
    { type: "setBypassMode", mode: "manual" },
    { type: "setBypassSetpoint", bar: 60 },
    { type: "setBypassOpening", percent: 50 },
    { type: "releaseBypassKnob" },
    { type: "blockScram", scram: "source-range", on: true },
  ])("refuses $type and changes nothing but the status", (command) => {
    expect(engine.send(command)).toEqual(REFUSED)
    const { status, ...after } = engine.snapshot()
    const { status: _before, ...before } = frozen
    expect(status).toContain(REFUSED.reason)
    expect(after).toEqual(before)
  })

  it("accepts acknowledge, and starts a fresh session on loading a preset", () => {
    expect(engine.send({ type: "acknowledge" })).toEqual({ ok: true })
    expect(engine.snapshot().alarms.every((alarm) => alarm.state !== "new")).toBe(true)
    expect(engine.send({ type: "loadPreset", preset: "hot-standby" })).toEqual({ ok: true })
    expect(engine.snapshot()).toMatchObject({ end: null, plantTime: 0, speed: 1, alarms: [] })
    expect(engine.snapshot().status).not.toContain(REFUSED.reason)
    engine.step()
    expect(engine.snapshot().plantTime).toBeGreaterThan(0)
  })
})

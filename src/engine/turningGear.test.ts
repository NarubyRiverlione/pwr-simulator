import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { PRESETS } from "./presets.ts"
import type { PresetId } from "./presets.ts"
import { turningGearRefusal } from "./turningGear.ts"

const gear = (on: boolean) => ({ type: "switchTurningGear", on }) as const
const shutGlands = { type: "switchGlandSteam", open: false } as const
const lube = (on: boolean) => ({ type: "switchLubeOilPump", position: on ? "on" : "off" }) as const
const jacking = (on: boolean) => ({ type: "switchJackingOilPump", on }) as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}
// Both oil pumps, the jacking oil pump once the lube oil pressure lets it
const oilUp = (engine: Engine) => {
  engine.send(lube(true))
  run(engine, 2)
  engine.send(jacking(true))
}
const shaft = (engine: Engine) => {
  const { turningGear, rotorSpeed } = engine.snapshot()
  return { turningGear, rotorSpeed }
}
const alarm = (engine: Engine, id: string) => engine.snapshot().alarms.find((other) => other.id === id)?.state
const actions = (engine: Engine) =>
  engine
    .snapshot()
    .log.filter(({ kind }) => kind === "action")
    .map(({ text }) => text)

const TURNING = { turningGear: true, rotorSpeed: 5 }
const STANDING = { turningGear: false, rotorSpeed: 0 }

describe("the turning gear", () => {
  it.each(Object.keys(PRESETS) as PresetId[])(
    "is as the preset %s has it, from the first moment",
    (preset) => {
      const engine = createEngine(preset)
      const atRest = preset === "cold-shutdown" ? STANDING : TURNING
      // On load the gear is on and has let go
      const expected = preset === "power-100" ? { turningGear: true, rotorSpeed: 3000 } : atRest
      expect(shaft(engine)).toEqual(expected)
      run(engine, 60)
      expect(shaft(engine)).toEqual(expected)
      expect(alarm(engine, "turning-gear-tripped")).toBeUndefined()
      expect(alarm(engine, "lube-oil-low")).toBeUndefined()
    },
  )

  it("turns the rotor at 5 rpm once switched on with both oil pumps, and logs it once", () => {
    const engine = createEngine()
    oilUp(engine)
    run(engine, 5)
    expect(engine.send(gear(true))).toEqual({ ok: true })
    expect(engine.send(gear(true))).toEqual({ ok: true })
    expect(shaft(engine)).toEqual({ turningGear: true, rotorSpeed: 0 })
    run(engine, 5)
    expect(shaft(engine).rotorSpeed).toBeCloseTo(2.5)
    run(engine, 5.2)
    expect(shaft(engine)).toEqual(TURNING)
    engine.send(gear(false))
    expect(engine.send(gear(false))).toEqual({ ok: true })
    expect(actions(engine).slice(-2)).toEqual(["Started turning gear", "Stopped turning gear"])
  })

  it("is refused without the lube oil, with the reason", () => {
    const engine = createEngine()
    const reason = "Turning gear start refused: lube oil pressure too low"
    expect(engine.send(gear(true))).toEqual({ ok: false, reason })
    expect(shaft(engine)).toEqual(STANDING)
    expect(engine.snapshot().status).toContain(reason)
  })

  it("is refused without the jacking oil, with the reason", () => {
    const engine = createEngine()
    engine.send(lube(true))
    run(engine, 5)
    const reason = "Turning gear start refused: jacking oil pressure too low"
    expect(engine.send(gear(true))).toEqual({ ok: false, reason })
    expect(engine.snapshot().status).toContain(reason)
    expect(shaft(engine)).toEqual(STANDING)
  })

  it("is refused until the oil is up to pressure", () => {
    const engine = createEngine()
    oilUp(engine)
    run(engine, 1)
    expect(engine.send(gear(true)).ok).toBe(false)
    run(engine, 1.2)
    expect(engine.send(gear(true))).toEqual({ ok: true })
    run(engine, 1)
    expect(shaft(engine).turningGear).toBe(true)
  })

  it("needs 0.3 bar and 60 bar of oil, and a rotor at 100 rpm or less", () => {
    const oil = { lubeOilPressure: 0.3, jackingOilPressure: 60 }
    expect(turningGearRefusal(oil, 100)).toBeNull()
    expect(turningGearRefusal({ ...oil, lubeOilPressure: 0.29 }, 0)).toContain("lube oil")
    expect(turningGearRefusal({ ...oil, jackingOilPressure: 59 }, 0)).toContain("jacking oil")
    expect(turningGearRefusal(oil, 101)).toBe("Turning gear start refused: rotor above 100 rpm")
  })

  it.each([
    ["jacking oil pump", jacking(false), 0.8, "jacking oil pressure too low"],
    // The bearings are below 0.3 bar after 7.3 s, and the jacking oil pump stops with the gear
    ["lube oil pump", lube(false), 7, "lube oil pressure too low"],
  ])("is stopped once its oil is too low after the %s stops, and stays off", (_, command, for_, why) => {
    const engine = createEngine("hot-standby")
    engine.send(command)
    run(engine, for_)
    expect(shaft(engine)).toEqual(TURNING)
    run(engine, 0.4)
    expect(shaft(engine).turningGear).toBe(false)
    expect(actions(engine).slice(-1)).toEqual([`Turning gear stopped: ${why}`])
    oilUp(engine)
    run(engine, 60)
    expect(shaft(engine)).toEqual(STANDING)
  })

  it("lets the rotor run down to rest in 30 s", () => {
    const engine = createEngine("hot-standby")
    engine.send(shutGlands)
    engine.send(gear(false))
    run(engine, 15)
    expect(shaft(engine).rotorSpeed).toBeCloseTo(2.5)
    run(engine, 15.2)
    expect(shaft(engine).rotorSpeed).toBe(0)
  })

  it("loads a preset with its own gear, without the trip of before", () => {
    const engine = createEngine("hot-standby")
    engine.send(jacking(false))
    run(engine, 1)
    engine.send({ type: "loadPreset", preset: "critical" })
    run(engine, 1)
    expect(shaft(engine)).toEqual(TURNING)
    expect(alarm(engine, "turning-gear-tripped")).toBeUndefined()
  })
})

describe("the warning Turning gear tripped", () => {
  it("stands from a trip until the gear is switched on again", () => {
    const engine = createEngine("hot-standby")
    engine.send(jacking(false))
    run(engine, 60)
    expect(alarm(engine, "turning-gear-tripped")).toBe("new")
    engine.send({ type: "acknowledge" })
    // Neither OFF nor a refused start ends it
    engine.send(gear(false))
    engine.send(gear(true))
    run(engine, 1)
    expect(alarm(engine, "turning-gear-tripped")).toBe("acknowledged")
    engine.send(jacking(true))
    run(engine, 3)
    engine.send(gear(true))
    run(engine, 1)
    expect(alarm(engine, "turning-gear-tripped")).toBeUndefined()
    expect(engine.snapshot().log.map(({ text }) => text)).toContain("Alarm: Turning gear tripped")
  })

  it("stays dark when the operator switches the gear off", () => {
    const engine = createEngine("hot-standby")
    engine.send(shutGlands)
    engine.send(gear(false))
    run(engine, 60)
    expect(alarm(engine, "turning-gear-tripped")).toBeUndefined()
  })
})

describe("the warning on the lube oil pressure with a turning rotor", () => {
  it("lights when the lube oil pump stops and goes out when the rotor stands", () => {
    const engine = createEngine("hot-standby")
    engine.send(lube(false))
    run(engine, 2)
    expect(alarm(engine, "lube-oil-low")).toBeUndefined()
    run(engine, 1)
    expect(alarm(engine, "lube-oil-low")).toBe("new")
    engine.send({ type: "acknowledge" })
    run(engine, 34)
    expect(alarm(engine, "lube-oil-low")).toBe("acknowledged")
    run(engine, 2)
    expect(alarm(engine, "lube-oil-low")).toBeUndefined()
    expect(shaft(engine)).toEqual(STANDING)
  })
})

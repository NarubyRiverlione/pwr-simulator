import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { createGlandSteam } from "./glandSteam.ts"
import { PRESETS } from "./presets.ts"
import type { PresetId } from "./presets.ts"
import { glandSealLost } from "./protection/limits.ts"

const glands = (open: boolean) => ({ type: "switchGlandSteam", open }) as const
const gear = (on: boolean) => ({ type: "switchTurningGear", on }) as const
const lube = (on: boolean) => ({ type: "switchLubeOilPump", position: on ? "on" : "off" }) as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}
// Both oil pumps and their pressures, the jacking oil pump once the lube oil pressure lets it
const oilUp = (engine: Engine) => {
  engine.send(lube(true))
  run(engine, 2)
  engine.send({ type: "switchJackingOilPump", on: true })
  run(engine, 3)
}
const seals = (engine: Engine) => {
  const { glandSteam, glandSteamPressure } = engine.snapshot()
  return { glandSteam, glandSteamPressure }
}
const alarm = (engine: Engine, id = "gland-seal-lost") =>
  engine.snapshot().alarms.find((other) => other.id === id)?.state
const actions = (engine: Engine) =>
  engine
    .snapshot()
    .log.filter(({ kind }) => kind === "action")
    .map(({ text }) => text)

const SEALED = { glandSteam: true, glandSteamPressure: 100 }
const SHUT = { glandSteam: false, glandSteamPressure: 0 }

// Cold shutdown with the rotor on turning gear, and a condensate pump unless left out
const turning = (condensatePump = true) => {
  const engine = createEngine()
  oilUp(engine)
  engine.send(gear(true))
  run(engine, 1)
  if (condensatePump) engine.send({ type: "switchCondensatePump", pump: 0, on: true })
  return engine
}

describe("the gland steam valve", () => {
  it.each(Object.keys(PRESETS) as PresetId[])(
    "is as the preset %s has it, from the first moment",
    (preset) => {
      const engine = createEngine(preset)
      const expected = preset === "cold-shutdown" ? SHUT : SEALED
      expect(seals(engine)).toEqual(expected)
      run(engine, 60)
      expect(seals(engine)).toEqual(expected)
      expect(alarm(engine)).toBeUndefined()
    },
  )

  it("is refused on a stopped rotor, with the reason", () => {
    const engine = createEngine()
    engine.send({ type: "switchCondensatePump", pump: 0, on: true })
    const reason = "Gland steam refused: rotor stopped"
    expect(engine.send(glands(true))).toEqual({ ok: false, reason })
    expect(engine.snapshot().status).toContain(reason)
    expect(seals(engine)).toEqual(SHUT)
  })

  it("is refused without a condensate pump, with the reason", () => {
    const engine = turning(false)
    const reason = "Gland steam refused: no condensate pump running"
    expect(engine.send(glands(true))).toEqual({ ok: false, reason })
    expect(engine.snapshot().status).toContain(reason)
  })

  it("opens on a turning rotor, reads low without 8 bar of steam, and logs each change once", () => {
    const engine = turning()
    expect(engine.send(glands(true))).toEqual({ ok: true })
    expect(engine.send(glands(true))).toEqual({ ok: true })
    expect(seals(engine)).toEqual({ glandSteam: true, glandSteamPressure: 0 })
    expect(engine.send(glands(false))).toEqual({ ok: true })
    expect(engine.send(glands(false))).toEqual({ ok: true })
    expect(actions(engine).slice(-2)).toEqual(["Opened gland steam valve", "Shut gland steam valve"])
  })

  it("seals from 8 bar in the steam generators", () => {
    const valve = createGlandSteam({ glandSteam: true })
    expect(valve.readout(8).glandSteamPressure).toBe(100)
    expect(valve.sealed(7.99)).toBe(false)
    expect(valve.readout(7.99)).toEqual({ glandSteam: true, glandSteamPressure: 0 })
    expect([valve.lost(8), valve.lost(7.99)]).toEqual([false, true])
  })

  it("is not shut by a condensate pump that stops later", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "switchCondensatePump", pump: 0, on: false })
    run(engine, 60)
    expect(seals(engine)).toEqual(SEALED)
  })

  it("is shut by the rotor standing, not by the trip of the gear, and stays shut", () => {
    const engine = createEngine("hot-standby")
    engine.send(lube(false))
    run(engine, 35)
    expect(engine.snapshot().turningGear).toBe(false)
    expect(seals(engine)).toEqual(SEALED)
    run(engine, 3)
    expect(seals(engine)).toEqual(SHUT)
    expect(actions(engine).slice(-1)).toEqual(["Gland steam shut: rotor stopped"])
    oilUp(engine)
    engine.send(gear(true))
    run(engine, 1)
    run(engine, 60)
    expect(seals(engine)).toEqual(SHUT)
  })

  it("keeps the turning gear from being stopped while open, with the reason", () => {
    const engine = createEngine("hot-standby")
    const reason = "Turning gear stop refused: gland steam open"
    expect(engine.send(gear(false))).toEqual({ ok: false, reason })
    expect(engine.snapshot()).toMatchObject({ turningGear: true })
    expect(engine.snapshot().status).toContain(reason)
    engine.send(glands(false))
    expect(engine.send(gear(false))).toEqual({ ok: true })
  })

  it("loads a preset with its own valve, without the loss of before", () => {
    const engine = createEngine("hot-standby")
    engine.send(lube(false))
    run(engine, 60)
    engine.send({ type: "loadPreset", preset: "critical" })
    run(engine, 1)
    expect(seals(engine)).toEqual(SEALED)
    expect(alarm(engine)).toBeUndefined()
  })
})

describe("the air past the glands", () => {
  it("lets the atmosphere in after about an hour and a half without pumps: the vacuum breaker", () => {
    const sealed = createEngine("hot-standby")
    const open = createEngine("hot-standby")
    open.send(glands(false))
    for (const plant of [sealed, open])
      for (let pump = 0; pump < 3; pump++) plant.send({ type: "switchVacuumPump", pump, position: "off" })
    run(open, 3600)
    expect(open.snapshot().condenserPressure).toBeLessThan(800)
    run(open, 3600)
    run(sealed, 2 * 3600)
    expect(open.snapshot().condenserPressure).toBeCloseTo(1013, -1)
    expect(sealed.snapshot().condenserPressure).toBeLessThan(100)
  })
})

describe("the warning Gland seal lost", () => {
  it("is watched below 500 mbar in the condenser", () => {
    expect(glandSealLost(true, 499)).toBe(true)
    expect(glandSealLost(true, 500)).toBe(false)
    expect(glandSealLost(false, 100)).toBe(false)
  })

  it("comes on when the valve shuts by itself, and stands until it is opened again", () => {
    const engine = createEngine("hot-standby")
    engine.send(lube(false))
    run(engine, 40)
    expect(alarm(engine)).toBe("new")
    expect(engine.snapshot().log.map(({ text }) => text)).toContain("Alarm: Gland seal lost")
    engine.send({ type: "acknowledge" })
    engine.send(glands(false))
    run(engine, 1)
    expect(alarm(engine)).toBe("acknowledged")
    oilUp(engine)
    engine.send(gear(true))
    run(engine, 1)
    engine.send(glands(true))
    run(engine, 1)
    expect(alarm(engine)).toBeUndefined()
  })

  it("stays dark when the operator shuts the valve", () => {
    const engine = createEngine("hot-standby")
    engine.send(glands(false))
    run(engine, 600)
    expect(alarm(engine)).toBeUndefined()
  })

  it("comes on with the valve open and too little steam, once there is a vacuum", () => {
    const engine = turning()
    for (let pump = 0; pump < 4; pump++) engine.send({ type: "switchCoolingWaterPump", pump, on: true })
    engine.send(glands(true))
    run(engine, 1)
    expect(alarm(engine)).toBeUndefined()
    for (let pump = 0; pump < 3; pump++) engine.send({ type: "switchVacuumPump", pump, position: "on" })
    run(engine, 3600)
    expect(engine.snapshot().condenserPressure).toBeLessThan(500)
    expect(alarm(engine)).toBe("new")
  })
})

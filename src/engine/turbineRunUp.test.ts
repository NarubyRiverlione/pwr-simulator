import { describe, expect, it } from "vitest"
import { createClock } from "./clock.ts"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Engine, PlaybackSpeed, Snapshot } from "./engine.ts"
import { PRESETS } from "./presets.ts"
import type { PresetId } from "./presets.ts"

const reset = { type: "resetTurbine" } as const
const trip = { type: "tripTurbine" } as const
const to = (speed: 500 | 1500 | 3000) => ({ type: "setTurbineSpeed", speed }) as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}

function runningUp(preset: PresetId = "power-10"): Engine {
  const engine = createEngine(preset)
  engine.send(reset)
  engine.send(to(3000))
  return engine
}

// MJ by which the secondary side's balance is off: the work of the turbine is out of the water and steam
function secondaryGap(before: Snapshot, now: Snapshot): number {
  const change = (name: keyof Snapshot["secondaryEnergy"]) =>
    now.secondaryEnergy[name] - before.secondaryEnergy[name]
  const into =
    change("primary") +
    change("feedwaterHeating") +
    change("feedPumps") +
    change("makeup") +
    change("startUpFeed")
  const out = ["turbine", "coolingWater", "reject", "atmosphere", "uncooled"] as const
  return into - out.reduce((sum, name) => sum + change(name), 0) - change("stored")
}

const primaryGap = ({ energy }: Snapshot) => energy.added - energy.removed - energy.stored

const water = ({ steamWater, deaeratorWater, condensate }: Snapshot) =>
  steamWater.held + deaeratorWater + condensate.hotwell + condensate.tank + condensate.lost

function balances(before: Snapshot, now: Snapshot) {
  expect(Math.abs(secondaryGap(before, now))).toBeLessThan(1)
  expect(Math.abs(primaryGap(now) - primaryGap(before))).toBeLessThan(1)
  expect(Math.abs(water(now) - water(before))).toBeLessThan(1)
  const { stored, losses } = now.rotorEnergy
  expect(now.secondaryEnergy.turbine).toBeCloseTo(stored + losses, 6)
}

describe("the turbine of a preset", () => {
  const AT_REST = (Object.keys(PRESETS) as PresetId[]).filter((id) => id !== "power-100")

  it.each(AT_REST)("starts tripped in %s, with the valve shut", (preset) => {
    const engine = createEngine(preset)
    run(engine, 10)
    expect(engine.snapshot()).toMatchObject({
      turbineTripped: true,
      turbineSpeedSetting: null,
      turbineValveOpening: 0,
      turbineSteamFlow: 0,
      rotorEnergy: { stored: 0, losses: 0 },
    })
  })

  it("starts tripped again when a preset is loaded", () => {
    const engine = runningUp()
    run(engine, 60)
    engine.send({ type: "loadPreset", preset: "power-10" })
    expect(engine.snapshot()).toMatchObject({
      turbineTripped: true,
      turbineSteamFlow: 0,
      rotorSpeed: 5,
      turningGearEngaged: true,
    })
  })
})

describe("RESET and TRIP", () => {
  it("logs both, and a trip by hand gives no alarm", () => {
    const engine = createEngine("power-10")
    expect(engine.send(reset)).toEqual({ ok: true })
    expect(engine.send(trip)).toEqual({ ok: true })
    run(engine, 1)
    const { log, alarms } = engine.snapshot()
    expect(log.map(({ text }) => text)).toEqual(["Turbine reset", "Turbine tripped by hand"])
    expect(alarms).toEqual([])
  })

  it("is refused with a standing rotor, with the reason", () => {
    const engine = createEngine()
    const reason = "Turbine reset refused: rotor not on turning gear"
    expect(engine.send(reset)).toEqual({ ok: false, reason })
    expect(engine.snapshot().status).toContain(reason)
    expect(engine.snapshot().turbineTripped).toBe(true)
  })

  it("works again while the rotor coasts down, and the run-up goes on from there", () => {
    const engine = runningUp()
    run(engine, 300)
    engine.send(trip)
    expect(engine.snapshot()).toMatchObject({ turbineValveOpening: 0, turbineSpeedSetting: null })
    run(engine, 120)
    const coasted = engine.snapshot().rotorSpeed
    expect(coasted).toBeLessThan(1450)
    expect(engine.send(reset)).toEqual({ ok: true })
    engine.send(to(1500))
    run(engine, 60)
    expect(engine.snapshot().rotorSpeed).toBeCloseTo(1500, 0)
  })
})

describe("the run-up in the plant", () => {
  it("reaches 3000 rpm in 10 minutes on about 20 kg/s, which the bypass gives up", () => {
    const engine = runningUp()
    const before = engine.snapshot()
    run(engine, 595)
    expect(engine.snapshot().rotorSpeed).toBeLessThan(2990)
    run(engine, 5)
    expect(engine.snapshot().rotorSpeed).toBeGreaterThan(2999)
    run(engine, 600)
    const now = engine.snapshot()

    expect(now.rotorSpeed).toBeCloseTo(3000, 0)
    expect(now.turbineSteamFlow).toBeGreaterThan(19)
    expect(now.turbineSteamFlow).toBeLessThan(21)
    expect(now.turbineValveOpening.toFixed(1)).toBe("1.0")
    expect(now.steamFlow).toBeCloseTo(before.steamFlow, -1)
    expect(before.bypassOpening - now.bypassOpening).toBeGreaterThan(2)
    expect(now.steamPressure).toBeCloseTo(before.steamPressure, 0)
    expect(now.coolantAverage).toBeCloseTo(before.coolantAverage, 0)
    expect(now.rotorEnergy.stored).toBeCloseTo(6000, 0)
    balances(before, now)
  })

  it("counts the flow of the turbine in the load of the steam generators", () => {
    const engine = runningUp("hot-standby")
    const before = engine.snapshot()
    run(engine, 900)
    const now = engine.snapshot()

    // More steam than the pump heat makes: the flow, the programmed level and the feedwater follow it
    expect(now.steamFlow).toBeGreaterThanOrEqual(now.turbineSteamFlow)
    expect(now.turbineSteamFlow).toBeGreaterThan(19)
    expect(now.programmedLevel).toBeGreaterThan(before.programmedLevel + 0.3)
    expect(now.coolantAverage).toBeLessThan(before.coolantAverage - 5)
    balances(before, now)
  })

  it("closes the balances while coasting down", () => {
    const engine = runningUp()
    run(engine, 660)
    engine.send(trip)
    const before = engine.snapshot()
    run(engine, 1800)
    const now = engine.snapshot()

    expect(now.rotorSpeed).toBeGreaterThan(600)
    expect(now.rotorEnergy.losses - before.rotorEnergy.losses).toBeGreaterThan(5000)
    expect(now.rotorEnergy.stored - before.rotorEnergy.stored).toBeCloseTo(
      before.rotorEnergy.losses - now.rotorEnergy.losses,
      6,
    )
    balances(before, now)
  })

  it("passes nothing with the isolation valves shut", () => {
    const engine = runningUp()
    engine.send({ type: "switchIsolationValves", open: false })
    run(engine, 60)
    expect(engine.snapshot().turbineSteamFlow).toBe(0)
  })

  it.each([10, 60, 300] as const)("gives the same run-up at %i times playback as at 1", (speed) => {
    const at = (playback: PlaybackSpeed) => {
      const engine = runningUp()
      const clock = createClock(engine)
      engine.send({ type: "setSpeed", speed: playback })
      for (let second = 0; second < 600 / playback; second++) clock.advance(1)
      const { speed: _, ...plant } = engine.snapshot()
      return plant
    }
    expect(at(speed)).toEqual(at(1))
  })
})

describe("the turning gear under a turbine", () => {
  const gear = (on: boolean) => ({ type: "switchTurningGear", on }) as const
  const jacking = (on: boolean) => ({ type: "switchJackingOilPump", on }) as const
  const shaft = (engine: Engine) => {
    const { turningGear, turningGearEngaged, rotorSpeed, glandSteam, jackingOilPump } = engine.snapshot()
    return { turningGear, turningGearEngaged, rotorSpeed, glandSteam, jackingOilPump }
  }
  const tripped = (engine: Engine) => engine.snapshot().alarms.some(({ id }) => id === "turning-gear-tripped")

  it("lets go above 5 rpm with its switch left ON, and without a warning", () => {
    const engine = runningUp()
    expect(shaft(engine).turningGearEngaged).toBe(true)
    run(engine, 1)
    expect(shaft(engine)).toMatchObject({ turningGear: true, turningGearEngaged: false })
    run(engine, 60)
    expect(tripped(engine)).toBe(false)
    expect(shaft(engine).jackingOilPump).toBe(true)
  })

  it("engages again when the rotor comes to rest, and the glands keep their steam", () => {
    const engine = runningUp()
    run(engine, 30)
    engine.send(trip)
    run(engine, 60)
    expect(shaft(engine).turningGearEngaged).toBe(false)
    run(engine, 1200)
    expect(shaft(engine)).toMatchObject({ turningGearEngaged: true, rotorSpeed: 5, glandSteam: true })
    expect(tripped(engine)).toBe(false)
  })

  it("does not mind lost oil while it is not engaged, until it has to engage", () => {
    const engine = runningUp()
    run(engine, 30)
    engine.send(jacking(false))
    run(engine, 10)
    expect(shaft(engine).turningGear).toBe(true)
    expect(tripped(engine)).toBe(false)
    engine.send(trip)
    run(engine, 1200)
    expect(shaft(engine)).toMatchObject({
      turningGear: false,
      turningGearEngaged: false,
      rotorSpeed: 0,
      glandSteam: false,
    })
    expect(tripped(engine)).toBe(true)
  })

  it("can be switched off and on again with the rotor faster than the gear", () => {
    const engine = runningUp()
    engine.send({ type: "switchGlandSteam", open: false })
    run(engine, 10)
    expect(engine.send(gear(false))).toEqual({ ok: true })
    expect(engine.send(gear(true))).toEqual({ ok: true })
    expect(shaft(engine)).toMatchObject({ turningGear: true, turningGearEngaged: false })
  })
})

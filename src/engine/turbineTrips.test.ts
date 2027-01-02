import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Command, Engine } from "./engine.ts"
import { turbineTripCause } from "./protection/turbineTrips.ts"
import type { TurbineTripReadings } from "./protection/turbineTrips.ts"

const reset = { type: "resetTurbine" } as const
const trip = { type: "tripTurbine" } as const
const test = { type: "setTurbineSpeed", speed: "overspeed" } as const
const to = (speed: 500 | 1500 | 3000) => ({ type: "setTurbineSpeed", speed }) as const
const isolation = (open: boolean) => ({ type: "switchIsolationValves", open }) as const
const lube = (on: boolean) => ({ type: "switchLubeOilPump", position: on ? "on" : "off" }) as const
const stopCooling = [0, 1, 2, 3].map((pump): Command => ({ type: "switchCoolingWaterPump", pump, on: false }))

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}

// Steps until the turbine trips
function untilTripped(engine: Engine, most: number) {
  for (let second = 0; second < most && !engine.snapshot().turbineTripped; second++) run(engine, 1)
  return engine.snapshot()
}

function at10(...commands: Command[]): Engine {
  const engine = createEngine("power-10")
  for (const command of [reset, ...commands]) engine.send(command)
  return engine
}

const alarmTexts = (engine: Engine) =>
  engine
    .snapshot()
    .log.filter(({ kind }) => kind !== "action")
    .map(({ text }) => text)
const tripAlarm = (engine: Engine) => engine.snapshot().alarms.find(({ id }) => id === "turbine-trip")
const refused = (reason: string) => ({ ok: false, reason: `Turbine reset refused: ${reason}` })

const CALM: TurbineTripReadings = {
  rotorSpeed: 3000,
  condenserPressure: 40,
  lubeOilPressure: 1.1,
  scrammed: false,
  cooled: true,
  isolationSwitchedOpen: true,
}

describe("the setpoints of the turbine trips", () => {
  it.each([
    [{}, null],
    [{ rotorSpeed: 3299.9 }, null],
    [{ rotorSpeed: 3300 }, "overspeed"],
    [{ condenserPressure: 253.9 }, null],
    [{ condenserPressure: 254 }, "condenser pressure"],
    [{ lubeOilPressure: 0.4 }, null],
    [{ lubeOilPressure: 0.39 }, "lube oil pressure"],
    [{ scrammed: true }, "reactor scram"],
    [{ cooled: false }, "no cooling water pump"],
    [{ isolationSwitchedOpen: false }, "isolation valves shut"],
    [{ scrammed: true, cooled: false }, "reactor scram"],
  ] as const)("names the cause of %o", (changes, cause) => {
    expect(turbineTripCause({ ...CALM, ...changes })).toBe(cause)
  })
})

// What brings each cause about, how long it takes to trip, and what takes it away again
const CAUSES = [
  ["reactor scram", [{ type: "scram" }], 1],
  ["no cooling water pump", stopCooling, 1],
  ["isolation valves shut", [isolation(false)], 1],
  ["lube oil pressure", [lube(false)], 10],
  [
    "condenser pressure",
    [
      { type: "switchGlandSteam", open: false },
      ...[0, 1, 2].map((pump): Command => ({ type: "switchVacuumPump", pump, position: "off" })),
    ],
    3600,
  ],
] as const satisfies readonly (readonly [string, readonly Command[], number])[]

describe.each(CAUSES)("the trip on %s", (cause, commands, within) => {
  it("shuts the valve, raises the alarm with its cause and refuses RESET while it stands", () => {
    const engine = at10(to(500))
    run(engine, 30)
    for (const command of commands) engine.send(command)
    const at = untilTripped(engine, within)
    run(engine, 1)

    expect(at).toMatchObject({
      turbineTripped: true,
      turbineTripCause: cause,
      turbineSpeedSetting: null,
      turbineValveOpening: 0,
      turbineSteamFlow: 0,
    })
    expect(tripAlarm(engine)).toMatchObject({ state: "new", cause })
    expect(engine.snapshot().log.map(({ text }) => text)).toContain(`Alarm: Turbine trip: ${cause}`)
    expect(engine.send(reset)).toEqual(refused(cause))
    expect(engine.snapshot().status).toContain(`Turbine reset refused: ${cause}`)
    expect(engine.snapshot().turbineTripped).toBe(true)
  })

  it("raises no alarm on a turbine that was not reset", () => {
    const engine = createEngine("power-10")
    for (const command of commands) engine.send(command)
    run(engine, within)
    expect(tripAlarm(engine)).toBeUndefined()
    expect(engine.snapshot()).toMatchObject({ turbineTripped: true, turbineTripCause: null })
    // Without lube oil the turning gear stops, and the standing rotor is named first
    const named = cause === "lube oil pressure" ? "rotor not on turning gear" : cause
    expect(engine.send(reset)).toEqual(refused(named))
  })
})

describe("the first cause and the alarm", () => {
  it("keeps the first cause when a later one comes, until RESET", () => {
    const engine = at10(isolation(false))
    engine.send({ type: "scram" })
    run(engine, 1)
    expect(engine.snapshot().turbineTripCause).toBe("isolation valves shut")
    expect(engine.send(reset)).toEqual(refused("reactor scram"))
    engine.send(trip)
    expect(engine.snapshot().turbineTripCause).toBe("isolation valves shut")
  })

  it("trips at once on a switch, also while paused", () => {
    const engine = at10()
    engine.send({ type: "setSpeed", speed: 0 })
    engine.send(isolation(false))
    expect(engine.snapshot().turbineTripped).toBe(true)
    engine.send(isolation(true))
    expect(engine.send(reset)).toEqual({ ok: true })
  })

  it("gives no alarm on a trip by hand, also not when a cause comes after it", () => {
    const engine = at10(trip)
    engine.send(isolation(false))
    run(engine, 1)
    expect(tripAlarm(engine)).toBeUndefined()
    expect(engine.snapshot().turbineTripCause).toBe("by hand")
  })

  it("ends on RESET, and comes as new with the next trip, also with no step between", () => {
    const engine = at10(isolation(false))
    run(engine, 1)
    engine.send(isolation(true))
    engine.send({ type: "acknowledge" })
    run(engine, 6)
    expect(tripAlarm(engine)?.state).toBe("acknowledged")
    expect(engine.send(reset)).toEqual({ ok: true })
    expect(tripAlarm(engine)).toBeUndefined()
    expect(engine.snapshot().turbineTripCause).toBeNull()
    engine.send({ type: "scram" })
    expect(tripAlarm(engine)).toMatchObject({ state: "new", cause: "reactor scram" })
  })

  it("drops the playback to 1×", () => {
    const engine = at10()
    engine.send({ type: "setSpeed", speed: 60 })
    for (const command of stopCooling) engine.send(command)
    run(engine, STEP_SECONDS)
    expect(engine.speed()).toBe(1)
  })
})

describe("the overspeed test", () => {
  it("is refused while tripped, and below 3000 rpm, with the reason", () => {
    const engine = createEngine("power-10")
    expect(engine.send(test)).toEqual({ ok: false, reason: "Turbine speed refused: turbine tripped" })
    engine.send(reset)
    const reason = "Overspeed test refused: turbine not at 3000 rpm"
    expect(engine.send(test)).toEqual({ ok: false, reason })
    engine.send(to(3000))
    run(engine, 590)
    expect(engine.send(test)).toEqual({ ok: false, reason })
    expect(engine.snapshot().turbineSpeedSetting).toBe(3000)
  })

  it("ramps on until the trip at 3300 rpm, and is not picked again by RESET", () => {
    const engine = at10(to(3000))
    run(engine, 660)
    expect(engine.send(test)).toEqual({ ok: true })
    run(engine, 30)
    expect(engine.send(test)).toEqual({ ok: true })
    expect(engine.snapshot().turbineSpeedSetting).toBe("overspeed")
    expect(engine.snapshot().rotorSpeed).toBeCloseTo(3150, -1)
    const at = untilTripped(engine, 60)
    expect(at.turbineTripCause).toBe("overspeed")
    expect(at.rotorSpeed).toBeGreaterThan(3290)
    expect(at.rotorSpeed).toBeLessThan(3310)

    // The rotor is soon below the setpoint again, and RESET leaves it to coast down
    run(engine, 30)
    expect(engine.send(reset)).toEqual({ ok: true })
    run(engine, 30)
    expect(engine.snapshot()).toMatchObject({ turbineSpeedSetting: null, turbineSteamFlow: 0 })
    expect(engine.snapshot().rotorSpeed).toBeLessThan(3200)
    expect(engine.snapshot().log.filter(({ text }) => text === "Overspeed test started")).toHaveLength(1)
  })

  it("trips in about a minute, and leaves the rotor to coast and the steam to the bypass", () => {
    const engine = at10(to(3000))
    run(engine, 900)
    const before = engine.snapshot()
    expect(before.rotorSpeed).toBeCloseTo(3000, 0)
    engine.send(test)
    const at = untilTripped(engine, 90)
    // 300 rpm at 300 rpm each minute
    expect(at.plantTime - before.plantTime).toBeGreaterThan(55)
    expect(at.plantTime - before.plantTime).toBeLessThan(70)
    expect(at.turbineSteamFlow).toBe(0)
    run(engine, 530)
    const now = engine.snapshot()
    expect(now.turbineSpeedSetting).toBeNull()
    expect(now.rotorSpeed).toBeLessThan(2000)
    expect(now.bypassOpening).toBeGreaterThan(before.bypassOpening)
    expect(now.steamPressure).toBeCloseTo(before.steamPressure, 0)
    expect(now.scram).toBeNull()
    expect(alarmTexts(engine)).toEqual(["Alarm: Turbine trip: overspeed"])
  })

  it("is left by picking 3000 rpm again", () => {
    const engine = at10(to(3000))
    run(engine, 660)
    engine.send(test)
    run(engine, 30)
    engine.send(to(3000))
    run(engine, 300)
    expect(engine.snapshot().rotorSpeed).toBeCloseTo(3000, 0)
    expect(engine.snapshot().turbineTripped).toBe(false)
  })
})

describe("a trip with the turbine at 3000 rpm", () => {
  // Runs 15 minutes, sends this, and watches the ten minutes of the coast-down
  function tripAtSpeed(...commands: Command[]) {
    const engine = at10(to(3000))
    run(engine, 900)
    for (const command of commands) engine.send(command)
    run(engine, 1)
    const tripped = engine.snapshot()
    let peak = tripped.steamPressure
    for (let second = 1; second < 600; second++) {
      run(engine, 1)
      peak = Math.max(peak, engine.snapshot().steamPressure)
    }
    const now = engine.snapshot()
    expect(tripped).toMatchObject({ turbineTripped: true, turbineSteamFlow: 0 })
    expect(now.turbineSpeedSetting).toBeNull()
    // Coasting down: about 1550 rpm ten minutes after the trip
    expect(now.rotorSpeed).toBeLessThan(2000)
    return { now, peak, alarms: alarmTexts(engine) }
  }

  it("by a scram keeps the steam pressure low", () => {
    const { now, peak, alarms } = tripAtSpeed({ type: "scram" })
    expect(now).toMatchObject({ turbineTripCause: "reactor scram", scram: "manual" })
    expect(peak).toBeLessThan(77)
    expect(alarms).toEqual(["SCRAM: manual", "Alarm: Turbine trip: reactor scram"])
  })

  it("by shut isolation valves loses the gland seals and leaves the steam to the relief valves", () => {
    const { now, peak, alarms } = tripAtSpeed(isolation(false))
    expect(now).toMatchObject({
      turbineTripCause: "isolation valves shut",
      isolationValveOpening: 0,
      scram: null,
    })
    expect(now.steamReliefValveOpening).toBeGreaterThan(0)
    expect(peak).toBeLessThan(80)
    expect(alarms).toEqual([
      "Alarm: Turbine trip: isolation valves shut",
      // No steam behind the valves for the glands
      "Alarm: Gland seal lost",
      "Alarm: Steam relief valve open",
    ])
  })

  it("by all cooling water lost shuts the bypass and leaves the steam to the relief valves", () => {
    const { now, peak, alarms } = tripAtSpeed(...stopCooling)
    expect(now).toMatchObject({
      turbineTripCause: "no cooling water pump",
      condenserShutOff: true,
      bypassOpening: 0,
      scram: null,
    })
    expect(now.steamReliefValveOpening).toBeGreaterThan(0)
    expect(peak).toBeLessThan(80)
    expect(alarms).toEqual(["Alarm: Turbine trip: no cooling water pump", "Alarm: Steam relief valve open"])
  })
})

describe("after a trip", () => {
  it("gives the steam back to the bypass without a scram", () => {
    const engine = at10(to(3000))
    const before = engine.snapshot()
    run(engine, 900)
    const running = engine.snapshot()
    engine.send(isolation(false))
    engine.send(isolation(true))
    run(engine, 600)
    const now = engine.snapshot()

    expect(now.turbineSteamFlow).toBe(0)
    expect(now.bypassOpening).toBeGreaterThan(running.bypassOpening + 1)
    expect(now.bypassOpening).toBeCloseTo(before.bypassOpening, 0)
    expect(now.steamPressure).toBeCloseTo(before.steamPressure, 0)
    expect(now.scram).toBeNull()
  })
})

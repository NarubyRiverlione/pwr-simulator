/**
 * The scram on a turbine trip above 50 % reactor power (ADR 0022). The 100 % preset starts with the turbine tripped and
 * its rotor on the turning gear, so a reset and a trip reach it at once.
 */
import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Command, Engine } from "./engine.ts"
import { createProtection } from "./protection/protection.ts"
import type { Readings } from "./protection/scrams.ts"

const reset = { type: "resetTurbine" } as const
const trip = { type: "tripTurbine" } as const
const pause = { type: "setSpeed", speed: 0 } as const

const run = (engine: Engine, seconds: number) => {
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) engine.step()
}

const send = (engine: Engine, ...commands: Command[]) => {
  for (const command of commands) expect(engine.send(command)).toEqual({ ok: true })
}

// Reactor at full power with the turbine reset
function ready(): Engine {
  const engine = createEngine("power-100")
  send(engine, reset)
  return engine
}

const log = (engine: Engine) =>
  engine
    .snapshot()
    .log.filter(({ kind }) => kind !== "action")
    .map(({ text }) => text)

const lit = (engine: Engine) => engine.snapshot().alarms.map(({ id }) => id)

describe("a turbine trip above 50 % reactor power", () => {
  it("scrams at once on a trip by hand, also while paused, with only the scram alarm", () => {
    const engine = ready()
    send(engine, pause, trip)
    expect(engine.snapshot()).toMatchObject({
      scram: "turbine trip",
      turbineTripped: true,
      turbineTripCause: "by hand",
    })
    expect(lit(engine)).toContain("scram")
    run(engine, 5)
    expect(lit(engine)).not.toContain("turbine-trip")
    expect(log(engine)).toContain("SCRAM: turbine trip")
  })

  it.each([
    ["isolation valves shut", [{ type: "switchIsolationValves", open: false }]],
    [
      "no cooling water pump",
      [0, 1, 2, 3].map((pump) => ({ type: "switchCoolingWaterPump", pump, on: false }) as const),
    ],
  ] as const)("scrams on a trip by a protection, and both alarms stand: %s", (cause, commands) => {
    const engine = ready()
    send(engine, ...commands)
    expect(engine.snapshot()).toMatchObject({ scram: "turbine trip", turbineTripCause: cause })
    run(engine, 1)
    expect(engine.snapshot().turbineTripCause).toBe(cause)
    expect(lit(engine)).toEqual(expect.arrayContaining(["scram", "turbine-trip"]))
    expect(engine.snapshot().alarms.find(({ id }) => id === "scram")?.cause).toBe("turbine trip")
  })

  it("leaves a scram that trips the turbine its own cause", () => {
    const engine = ready()
    send(engine, { type: "scram" })
    run(engine, 1)
    expect(engine.snapshot()).toMatchObject({ scram: "manual", turbineTripCause: "reactor scram" })
  })

  it("lets the scram be reset with the turbine still tripped, and does not scram again", () => {
    const engine = ready()
    send(engine, trip)
    run(engine, 30)
    send(engine, trip)
    send(engine, { type: "resetScram" })
    run(engine, 30)
    expect(engine.snapshot()).toMatchObject({ scram: null, turbineTripped: true })
  })

  it("does not scram on a turbine that stands tripped", () => {
    const engine = createEngine("power-100")
    send(engine, trip)
    run(engine, 30)
    expect(engine.snapshot()).toMatchObject({ scram: null, turbineTripped: true })
  })
})

describe("the limit of the scram on a turbine trip", () => {
  it.each([
    [50, null],
    [50.001, "turbine trip"],
  ])("at %s %% reactor power the cause is %s", (power, cause) => {
    const protection = createProtection(
      ["source-range", "intermediate-range", "power-range-low"],
      () => undefined,
    )
    const readings = {
      power,
      period: null,
      countRate: 0,
      pressure: 155,
      flow: 100,
      deltaT: 0,
      marginToBoiling: 30,
      steamGeneratorLevel: 50,
    } as Readings
    protection.turbineTripped(readings)
    expect(protection.snapshot(readings).scram).toBe(cause)
  })
})

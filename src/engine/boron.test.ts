import { describe, expect, it } from "vitest"
import { createBoron, mixingSeconds } from "./boron.ts"
import { coldShutdownMargin, moderator, reactivity } from "./core/reactivity.ts"
import { createClock } from "./clock.ts"
import { createEngine, STEP_SECONDS } from "./engine.ts"
import type { Command, Engine } from "./engine.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) engine.step()
  return engine.snapshot()
}

const borate = (litres: number): Command => ({ type: "startInjection", kind: "borate", litres })
const dilute = (litres: number): Command => ({ type: "startInjection", kind: "dilute", litres })
const PUMPS = [0, 1, 2, 3]
const texts = (engine: Engine) => engine.snapshot().log.map(({ text }) => text)

describe("borating and diluting", () => {
  it.each([
    ["about 33 L of boric acid", borate(33), 1],
    ["about 245 L of water", dilute(245), -1],
  ] as const)("moves the concentration by a ppm with %s, hot", (_name, command, change) => {
    const engine = createEngine("hot-standby")
    const before = engine.snapshot()
    engine.send(command)
    const after = run(engine, 600)
    expect(after.boron - before.boron).toBeCloseTo(change, 1)
    // 12 pcm per ppm at 292 °C, down to what the pump heat and the fuel have not moved
    expect((after.reactivity - before.reactivity) / (after.boron - before.boron)).toBeCloseTo(-12, 0)
  })

  it.each([
    ["borate", 1.9],
    ["dilute", 5],
  ] as const)("%ss at %d L/s and ends at exactly the set amount", (kind, rate) => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "startInjection", kind, litres: 100.35 })
    expect(run(engine, 10).injection).toEqual({
      kind,
      litres: 100.35,
      injected: expect.closeTo(rate * 10, 9),
    })
    expect(run(engine, 100).injection).toBeNull()
    expect(texts(engine)[1]).toMatch(/done: 100.35 L of/)
  })

  it("ends on its last step when the amount is a whole number of steps", () => {
    const engine = createEngine("hot-standby")
    engine.send(dilute(5))
    expect(run(engine, 1).injection).toBeNull()
  })

  it("stops on command, and the concentration goes on settling", () => {
    const engine = createEngine("hot-standby")
    engine.send(borate(1000))
    const running = run(engine, 20)
    engine.send({ type: "stopInjection" })
    expect(engine.snapshot().injection).toBeNull()
    expect(run(engine, 60).boron).toBeGreaterThan(running.boron)
    expect(texts(engine)).toEqual([
      "Borating started: 1000 L of boric acid",
      "Borating stopped at 38 of 1000 L",
    ])
    engine.send({ type: "stopInjection" })
    expect(texts(engine)).toHaveLength(2)
  })

  it("gives the same result at any playback speed", () => {
    const at = (speed: 1 | 60) => {
      const engine = createEngine("hot-standby")
      engine.send(borate(70))
      engine.send({ type: "setSpeed", speed })
      const clock = createClock(engine)
      for (let i = 0; i < 120 / speed; i++) clock.advance(1)
      return { ...engine.snapshot(), speed: 1 }
    }
    expect(at(60)).toEqual(at(1))
  })

  it("does not change the concentration while the plant heats up", () => {
    const engine = createEngine("cold-shutdown")
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    for (const pump of PUMPS) engine.send({ type: "switchPump", pump, on: true })
    expect(run(engine, 3600).boron).toBe(825)
  })

  it.each([
    [{ type: "startInjection", kind: "borate", litres: 0 }, "set an amount above 0 L"],
    [{ type: "startInjection", kind: "borate", litres: Number.NaN }, "set an amount above 0 L"],
    [{ type: "startInjection", kind: "flush", litres: 10 }, "No injection called flush"],
  ])("refuses %o", (command, reason) => {
    const engine = createEngine("hot-standby")
    const result = engine.send(command as Command)
    expect(result).toEqual({ ok: false, reason: expect.stringContaining(reason) })
    expect(engine.snapshot()).toMatchObject({ injection: null, log: [], status: expect.any(Array) })
  })

  it("refuses a second injection while one runs", () => {
    const engine = createEngine("hot-standby")
    engine.send(borate(100))
    expect(engine.send(dilute(100))).toEqual({
      ok: false,
      reason: "Injection refused: one is already running",
    })
    expect(engine.snapshot().injection?.kind).toBe("borate")
  })

  it("is not stopped by a scram, nor refused by the withdrawal blocks", () => {
    const engine = createEngine("cold-shutdown")
    expect(engine.send(dilute(100))).toEqual({ ok: true })
    engine.send({ type: "scram" })
    expect(run(engine, 1).injection).not.toBeNull()
    expect(engine.snapshot().injection?.kind).toBe("dilute")
  })

  it("starts over with a loaded preset", () => {
    const engine = createEngine("hot-standby")
    engine.send(borate(1000))
    run(engine, 100)
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    expect(engine.snapshot()).toMatchObject({ boron: 825, injection: null })
  })
})

describe("circulation", () => {
  const still = () => {
    const engine = createEngine("cold-shutdown")
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    return engine
  }

  it("is needed to start", () => {
    const engine = still()
    const reason = "Injection refused: no reactor coolant pump or residual heat removal running"
    expect(engine.send(borate(10))).toEqual({ ok: false, reason })
    expect(engine.snapshot().status).toContain(reason)
  })

  it("stops and logs the injection when lost, which does not resume", () => {
    const engine = createEngine("cold-shutdown")
    engine.send(borate(1000))
    run(engine, 10)
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    const stopped = run(engine, 1)
    expect(stopped.injection).toBeNull()
    expect(stopped.status).toContain(
      "Injection stopped: no reactor coolant pump or residual heat removal running",
    )
    expect(texts(engine)[texts(engine).length - 1]).toBe(
      "Borating stopped at 19 of 1000 L: no reactor coolant pump or residual heat removal running",
    )
    engine.send({ type: "switchResidualHeatRemoval", on: true })
    expect(run(engine, 1).injection).toBeNull()
  })
})

describe("mixing", () => {
  it.each([
    [4, false, 13],
    [1, false, 52],
    [1, true, 52],
    [0, true, 600],
    [0, false, 600],
  ])("lags with %i pumps and residual heat removal %s by about %i s", (pumps, residualHeatRemoval, tau) => {
    expect(mixingSeconds({ pumps, residualHeatRemoval }) / tau).toBeCloseTo(1, 1)
  })

  it("follows the mixed value with that lag", () => {
    const boron = createBoron(825, () => undefined)
    const circulation = { pumps: 1, residualHeatRemoval: false }
    boron.start("borate", 1.9, circulation)
    for (let i = 0; i < 516; i++) boron.step(STEP_SECONDS, 200_000, circulation)
    const change = 7000 + (825 - 7000) * Math.exp(-1.9 / 200_000) - 825
    expect((boron.concentration() - 825) / change).toBeCloseTo(1 - Math.exp(-1), 2)
  })
})

describe("moderator coefficient", () => {
  const coefficient = (celsius: number, ppm: number) =>
    (moderator(celsius + 0.001, ppm) - moderator(celsius - 0.001, ppm)) / 0.002

  // The change from 825 ppm that docs/research/boron.md tabulates
  it.each([
    [50, 0, -3.2 - 1.24],
    [50, 2000, 6.5 - 1.24],
    [292, 500, -25.2 - -17.45],
    [292, 1500, -0.5 - -17.45],
  ])("moves at %i °C and %i ppm as the curves do", (celsius, ppm, change) => {
    expect(coefficient(celsius, ppm) - coefficient(celsius, 825)).toBeCloseTo(change, 0)
  })

  it("holds the 2000 ppm curve above 2000 ppm", () => {
    expect(moderator(50, 3000)).toBeCloseTo(moderator(50, 2000), 9)
  })

  const conditions = createEngine("hot-standby").snapshot()
  const worth = (celsius: number) => {
    const at = (boron: number) => reactivity({ ...conditions, coolantAverage: celsius, fuel: celsius, boron })
    return at(825) - at(826)
  }

  it.each([
    [50, 14.8],
    [292, 12],
  ])("makes a ppm at %i °C worth about %d pcm", (celsius, pcm) => {
    expect(worth(celsius)).toBeCloseTo(pcm, 1)
  })
})

describe("neutron level alarm", () => {
  const lit = (engine: Engine) => engine.snapshot().alarms.some(({ id }) => id === "count-rate-rising")

  it("stays out on a withdrawal of the shutdown banks, hot", () => {
    const engine = createEngine("hot-standby")
    run(engine, 1)
    const before = engine.snapshot().countRate
    for (const bank of ["SA", "SB", "SC", "SD", "SE"] as const) {
      engine.send({ type: "selectRods", selection: bank })
      engine.send({ type: "moveRods", direction: "out" })
      run(engine, 300)
    }
    expect(engine.snapshot().countRate).toBeGreaterThan(2 * before)
    expect(texts(engine).filter((text) => text.startsWith("Alarm"))).toEqual([])
  })

  it("stays out on a try to withdraw them cold", () => {
    const engine = createEngine("cold-shutdown")
    engine.send({ type: "selectRods", selection: "SA" })
    engine.send({ type: "moveRods", direction: "out" })
    run(engine, 60)
    expect(lit(engine)).toBe(false)
  })

  it("starts over when a preset is loaded", () => {
    const engine = createEngine("hot-standby")
    engine.send(dilute(60_000))
    run(engine, 3 * 3600)
    expect(lit(engine)).toBe(true)
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    run(engine, 1)
    expect(lit(engine)).toBe(false)
  })
})

describe("cold shutdown margin warning", () => {
  const warning = (engine: Engine) => engine.snapshot().alarms.find(({ id }) => id === "cold-margin-low")
  // Step until the warning changes, and give the boron at that moment
  const boronWhen = (engine: Engine, state: "new" | "cleared") => {
    for (let i = 0; i < 4 * 3600 * 10; i++) {
      engine.step()
      if (warning(engine)?.state === state) return engine.snapshot().boron
    }
    throw new Error(`no ${state} warning`)
  }

  it.each(["cold-shutdown", "hot-standby", "critical"] as const)(
    "comes on at about 680 ppm diluting from %s and clears at about 690 ppm",
    (preset) => {
      const engine = createEngine(preset)
      engine.send(dilute(60_000))
      expect(boronWhen(engine, "new")).toBeCloseTo(682, 0)
      engine.send({ type: "stopInjection" })
      engine.send(borate(5000))
      expect(boronWhen(engine, "cleared")).toBeCloseTo(689, 0)
    },
  )

  // 100 % power and a critical start after some histories have less boron than the limit
  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10"] as const)(
    "is out at the start of %s",
    (preset) => {
      const engine = createEngine(preset)
      run(engine, 1)
      expect(warning(engine)).toBeUndefined()
    },
  )

  it("takes neither the rods, the coolant temperature nor the xenon into account", () => {
    const conditions = createEngine("hot-standby").snapshot()
    const inRods = createEngine("cold-shutdown").snapshot().rods
    const cold = { rods: inRods, coolantAverage: 50, fuel: 50, xenon: 0 }
    for (const boron of [600, 682, 825])
      expect(coldShutdownMargin(boron)).toBeCloseTo(-reactivity({ ...conditions, ...cold, boron }), 9)
  })
})

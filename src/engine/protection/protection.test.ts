import { describe, expect, it } from "vitest"
import { holdLevel, resetColdStart } from "../../../sim/operators.ts"
import { VALVE_ALARM } from "./alarms.ts"
import { createClock } from "../clock.ts"
import { createEngine } from "../engine.ts"
import type { Command, Engine, PlaybackSpeed } from "../engine.ts"
import type { PresetId } from "../presets.ts"
import type { RodSelection } from "../rods/drive.ts"
import type { ScramId } from "./scrams.ts"
import { createProtection } from "./protection.ts"

const PERIOD = "WITHDRAWAL BLOCKED: PERIOD SHORT"
const COLD = "WITHDRAWAL BLOCKED: COOLANT BELOW 288 °C"
const SCRAMMED = "WITHDRAWAL BLOCKED: SCRAM NOT RESET"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 10); i++) engine.step()
  return engine.snapshot()
}

const pull = (engine: Engine, selection: RodSelection) => {
  engine.send({ type: "selectRods", selection })
  return engine.send({ type: "moveRods", direction: "out" })
}

const alarm = (engine: Engine, id: string) => engine.snapshot().alarms.find((other) => other.id === id)?.state
const texts = (engine: Engine) => engine.snapshot().log.map((entry) => entry.text)

// What cold shutdown starts with: tripped on the low level, both tiles seen
const AT_COLD_START = [
  { id: "scram", state: "acknowledged", cause: "steam generator level low" },
  { id: "steam-generator-low", state: "acknowledged" },
]
const AT_START = "Reactor tripped at start: steam generator level low"

// Cold shutdown with the steam generators filled and the scram reset, where the rod lever works
function resetCold() {
  const engine = createEngine("cold-shutdown")
  resetColdStart(engine)
  return engine
}

// Steps until the condition holds
function until(engine: Engine, condition: () => boolean) {
  for (let i = 0; !condition(); i++) {
    expect(i).toBeLessThan(6000)
    engine.step()
  }
}

// Readings at which nothing is raised
const calmReadings = {
  countRate: 100,
  period: null,
  power: 0.00001,
  coolantAverage: 292,
  pressure: 155,
  flow: 100,
  deltaT: 20,
  marginToBoiling: 50,
  pressurizerValveOpen: false,
  steamReliefValveOpen: false,
  steamSafetyValveOpen: false,
  steamGeneratorLevel: 40,
  deaeratorLevel: 50,
  steamFlow: 400,
  mainFeedwaterFlow: 400,
  feedPumpsTripped: null,
  hotwellLevel: 50,
  tankContent: 1700,
  steamGeneratorHeat: 20,
  turbineHeat: 0,
  bypassLimit: 40,
  bypassMode: "automatic" as const,
  bypassSignal: "pressure" as const,
  bypassOpening: 50,
  bypassMaxOpening: 100,
  steamPressure: 76.3,
  bypassSetpoint: 76.3,
  coldShutdownMargin: 5000,
  rodsIn: false,
  residualHeatRemoval: false,
  allPumpsRunning: true,
  condenserPressure: 20,
  bypassWarmEnough: true,
  lubeOilPressure: 1.1,
  rotorSpeed: 0,
  turningGearTripped: false,
  glandSealLost: false,
  exhaustMoisture: null,
  turbineTrip: null,
  breakerClosed: false,
  referenceTemperature: 291.7,
}

describe("manual scram and reset", () => {
  it("drops every rod in 2.4 s from all out, and names the cause", () => {
    const engine = createEngine("critical")
    pull(engine, "D")
    expect(engine.send({ type: "scram" })).toEqual({ ok: true })
    expect(engine.snapshot()).toMatchObject({ scram: "manual", lever: null })
    expect(engine.snapshot().alarms).toEqual([{ id: "scram", state: "new", cause: "manual" }])
    expect(run(engine, 2.3).rods.SA[0]).toBeGreaterThan(0)
    expect(Object.values(run(engine, 0.1).rods).flat()).toEqual(Array(15).fill(0))
  })

  it("keeps the first cause and one log entry when pressed again", () => {
    const engine = createEngine("critical")
    engine.send({ type: "blockScram", scram: "source-range", on: false })
    engine.send({ type: "scram" })
    expect(engine.snapshot().scram).toBe("source range high")
    expect(texts(engine).filter((text) => text.startsWith("SCRAM"))).toEqual(["SCRAM: source range high"])
  })

  it("never blocks insertion or the scram, and blocks withdrawal until reset", () => {
    const engine = createEngine("cold-shutdown")
    expect(engine.send({ type: "scram" })).toEqual({ ok: true })
    engine.send({ type: "selectRods", selection: "SA" })
    expect(engine.send({ type: "moveRods", direction: "in" })).toEqual({ ok: true })
    expect(engine.snapshot().lever).toBeNull()
    expect(pull(engine, "SA")).toEqual({ ok: false, reason: SCRAMMED })
    // Cold as well, so the two causes are one message
    expect(engine.snapshot().status).toContain("WITHDRAWAL BLOCKED: SCRAM NOT RESET, COOLANT BELOW 288 °C")
  })

  it("resets once all rods are in, and only then", () => {
    const engine = createEngine("critical")
    expect(engine.send({ type: "resetScram" })).toMatchObject({ ok: false })
    engine.send({ type: "scram" })
    const refused = { ok: false, reason: "Scram reset refused: rods not all in" }
    expect(engine.send({ type: "resetScram" })).toEqual(refused)
    expect(engine.snapshot().status).toContain(refused.reason)
    run(engine, 3)
    expect(engine.send({ type: "resetScram" })).toEqual({ ok: true })
    expect(engine.snapshot().scram).toBeNull()
    expect(texts(engine)).toContain("Scram reset")
    expect(pull(engine, "SA")).toEqual({ ok: true })
  })
})

describe("source range block", () => {
  const block = (on: boolean): Command => ({ type: "blockScram", scram: "source-range", on })

  it("starts blocked in the critical preset, at about the scram count rate", () => {
    const snapshot = run(createEngine("critical"), 60)
    expect(snapshot.countRate).toBeGreaterThanOrEqual(1e5)
    expect(snapshot.blockedScrams).toEqual(["source-range"])
    expect(snapshot.scram).toBeNull()
  })

  it.each(["cold-shutdown", "hot-standby"] satisfies PresetId[])("is refused in %s", (preset) => {
    const engine = createEngine(preset)
    expect(engine.send(block(true))).toEqual({
      ok: false,
      reason: "Scram block refused: power not above 0.0001 %",
    })
    expect(engine.snapshot()).toMatchObject({ blockedScrams: [], blockableScrams: [] })
  })

  it.each(["short-period", "toString"])("has no block for %s", (scram) => {
    const command = { type: "blockScram", scram, on: true } as unknown as Command
    expect(createEngine("critical").send(command)).toMatchObject({ ok: false })
  })

  it("can be removed and set again, which is logged", () => {
    const engine = createEngine("critical")
    expect(engine.send(block(true))).toEqual({ ok: true })
    expect(texts(engine)).toEqual([])
    engine.send(block(false))
    expect(engine.snapshot().scram).toBe("source range high")
    expect(engine.send(block(true))).toEqual({ ok: true })
    expect(texts(engine)).toEqual(
      expect.arrayContaining([
        "Scram block removed: source range high",
        "Scram block set: source range high",
      ]),
    )
  })

  it("comes back when power falls, and not before", () => {
    const engine = createEngine("critical")
    engine.send({ type: "scram" })
    until(engine, () => engine.snapshot().blockedScrams.length === 0)
    expect(engine.snapshot().power).toBeLessThanOrEqual(0.0001)
    expect(engine.snapshot().countRate).toBeLessThan(1e5)
    expect(texts(engine)).toContain("Scram block removed, power low: source range high")
  })
})

describe("short period", () => {
  const rising = () => {
    const engine = createEngine("critical")
    pull(engine, "sequence")
    until(engine, () => alarm(engine, "short-period") === "new")
    return engine
  }

  it("blocks withdrawal below 30 s and keeps insertion free", () => {
    const engine = rising()
    const blocked = engine.snapshot()
    expect(blocked.period).toBeLessThan(30)
    expect(blocked.status).toContain(PERIOD)
    // The step under way is finished, so the rods come to stand, against a lever still held, on a whole step
    until(engine, () => engine.snapshot().moving.length === 0)
    const stopped = engine.snapshot().rods
    for (const percent of stopped.C)
      expect((percent / 100) * 228).toBeCloseTo(Math.round((percent / 100) * 228), 6)
    engine.send({ type: "releaseRods" })
    engine.send({ type: "moveRods", direction: "in" })
    expect(run(engine, 5).rods.C[0]).toBeLessThan(stopped.C[0] as number)
  })

  it("refuses a new pull while the period is short", () => {
    const engine = rising()
    engine.send({ type: "releaseRods" })
    pull(engine, "sequence")
    const short = (engine.snapshot().period ?? 0) < 30
    expect(engine.snapshot().status.includes(PERIOD)).toBe(short)
  })

  it("is one alarm for as long as the lever is held, and new again after it", () => {
    const engine = rising()
    engine.send({ type: "acknowledge" })
    for (let second = 0; second < 120; second++) {
      expect(run(engine, 1).status).toContain(PERIOD)
      expect(alarm(engine, "short-period")).toBe("acknowledged")
    }
    expect(texts(engine).filter((text) => text.startsWith("Alarm: Short"))).toHaveLength(1)
    engine.send({ type: "releaseRods" })
    until(engine, () => alarm(engine, "short-period") === undefined)
    expect(engine.snapshot().status).not.toContain(PERIOD)
    pull(engine, "sequence")
    until(engine, () => alarm(engine, "short-period") === "new")
  })
})

// Raises power from the critical preset towards a percentage, holding a small reactivity, with these scrams blocked
function raise(engine: Engine, to: number, blocks: readonly ScramId[], done: () => boolean) {
  engine.send({ type: "selectRods", selection: "sequence" })
  for (let second = 0; !done(); second++) {
    expect(second).toBeLessThan(6000)
    const { power, reactivity, period, blockableScrams, blockedScrams } = engine.snapshot()
    for (const scram of blocks)
      if (blockableScrams.includes(scram) && !blockedScrams.includes(scram))
        engine.send({ type: "blockScram", scram, on: true })
    const target = Math.min(3 * (to - power), 40)
    const rising = period !== null && period > 0 && period < 100
    if (reactivity < target - 1 && !rising) engine.send({ type: "moveRods", direction: "out" })
    else if (reactivity > target + 5) engine.send({ type: "moveRods", direction: "in" })
    else engine.send({ type: "releaseRods" })
    holdLevel(engine.snapshot(), engine.send)
    run(engine, 1)
  }
}

const BOTH: readonly ScramId[] = ["intermediate-range", "power-range-low"]

describe("scram reset with a condition standing", () => {
  const refused = { ok: false, reason: "Scram reset refused: source range high" }
  const unblockSource: Command = { type: "blockScram", scram: "source-range", on: false }

  // At 20 % power, so that the count rate is still far above its setpoint once the rods are in
  const atPower = () => {
    const engine = createEngine("critical")
    raise(engine, 30, BOTH, () => engine.snapshot().power > 20)
    return engine
  }

  const state = (engine: Engine) => {
    const { scram, blockedScrams, log } = engine.snapshot()
    return { scram, blockedScrams, log }
  }

  const expectRefused = (engine: Engine) => {
    const before = state(engine)
    expect(engine.send({ type: "resetScram" })).toEqual(refused)
    expect(state(engine)).toEqual(before)
    expect(engine.snapshot().status).toContain(refused.reason)
  }

  const expectAccepted = (engine: Engine) => {
    expect(engine.send({ type: "resetScram" })).toEqual({ ok: true })
    expect(run(engine, 0.1).scram).toBeNull()
  }

  it("is refused on a condition other than the first cause", () => {
    const engine = atPower()
    engine.send({ type: "scram" })
    run(engine, 3)
    // The source range block is still on, above the power at which it comes off
    engine.send(unblockSource)
    expect(engine.snapshot().scram).toBe("manual")
    expectRefused(engine)
  })

  it("ignores a blocked scram", () => {
    const engine = atPower()
    engine.send({ type: "scram" })
    expect(run(engine, 3).countRate).toBeGreaterThan(1e5)
    expect(engine.snapshot().blockedScrams).toContain("source-range")
    expectAccepted(engine)
  })

  it("ignores a scram that is not armed", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "scram" })
    for (let pump = 0; pump < 4; pump++) engine.send({ type: "switchPump", pump, on: false })
    // Below the flow scram setpoint, which is watched only at power
    expect(run(engine, 60).flow).toBeLessThan(90)
    expectAccepted(engine)
  })
})

describe("scrams and alarm on power", () => {
  const scrammed = (engine: Engine) => () => engine.snapshot().scram !== null

  it.each([
    [[], "intermediate range high"],
    [["intermediate-range"], "power range high, low setting"],
  ] as const)("with %j blocked scrams at 25 %% on %s", (blocks, cause) => {
    const engine = createEngine("critical")
    raise(engine, 100, blocks, scrammed(engine))
    expect(engine.snapshot().scram).toBe(cause)
    // The rods have had at most a second to fall
    expect(engine.snapshot().power).toBeLessThan(30)
  })

  it.each(BOTH)("refuses the %s block at 10 %% power and below", (scram) => {
    expect(createEngine("critical").send({ type: "blockScram", scram, on: true })).toEqual({
      ok: false,
      reason: "Scram block refused: power not above 10 %",
    })
  })

  it("lets power pass 25 % with both blocked, and brings the blocks back when power falls", () => {
    const engine = createEngine("critical")
    raise(engine, 70, BOTH, () => engine.snapshot().power > 52)
    // More than the 52 % the bypass takes: the pressure rises and the steam relief valve opens. Raised this fast, the
    // controller lags and the valve is not yet fully open, so only "near its limit" is on besides
    expect(engine.snapshot()).toMatchObject({
      scram: null,
      alarms: [
        { id: "bypass-near-limit", state: "new" },
        { id: "steam-relief-open", state: "new" },
      ],
    })
    expect(engine.snapshot().blockedScrams).toEqual(["source-range", ...BOTH])
    engine.send({ type: "scram" })
    until(engine, () => !engine.snapshot().blockedScrams.includes("intermediate-range"))
    expect(engine.snapshot().power).toBeLessThanOrEqual(10)
    expect(engine.snapshot().blockedScrams).toEqual(["source-range"])
    expect(texts(engine)).toEqual(
      expect.arrayContaining([
        "Scram block removed, power low: intermediate range high",
        "Scram block removed, power low: power range high, low setting",
      ]),
    )
  })

  it("alarms above 103 % and scrams at 109 % as rods keep coming out at power", () => {
    // From the full power preset, where the turbine holds its load while the rods come out
    const engine = createEngine("power-100")
    engine.send({ type: "selectRods", selection: "sequence" })
    engine.send({ type: "moveRods", direction: "out" })
    until(engine, () => alarm(engine, "power-high") === "new")
    expect(engine.snapshot().power).toBeGreaterThan(103)
    expect(engine.snapshot().scram).toBeNull()
    until(engine, scrammed(engine))
    expect(engine.snapshot().scram).toBe("power range high")
    expect(texts(engine)).toContain("Alarm: Power high")
  })
})

describe("coolant cold alarm", () => {
  it("comes on when withdrawal is tried, and clears when the lever is let go", () => {
    const engine = resetCold()
    expect(run(engine, 60).alarms).toEqual([])
    expect(pull(engine, "SA")).toEqual({ ok: false, reason: COLD })
    expect(alarm(engine, "coolant-cold")).toBe("new")
    engine.send({ type: "releaseRods" })
    expect(alarm(engine, "coolant-cold")).toBe("cleared")
    engine.send({ type: "acknowledge" })
    expect(engine.snapshot().alarms).toEqual([])
    expect(texts(engine)).toEqual(
      expect.arrayContaining(["Alarm: Coolant cold, withdrawal blocked", "Alarms acknowledged"]),
    )
  })

  it("stays acknowledged while tried, is new again when tried again", () => {
    const engine = resetCold()
    pull(engine, "SA")
    engine.send({ type: "acknowledge" })
    expect(alarm(engine, "coolant-cold")).toBe("acknowledged")
    engine.send({ type: "releaseRods" })
    expect(alarm(engine, "coolant-cold")).toBeUndefined()
    pull(engine, "SA")
    engine.send({ type: "releaseRods" })
    pull(engine, "SA")
    expect(alarm(engine, "coolant-cold")).toBe("new")
  })

  it("logs nothing when there is nothing to acknowledge", () => {
    const engine = createEngine()
    expect(engine.send({ type: "acknowledge" })).toEqual({ ok: true })
    expect(texts(engine)).toEqual([AT_START])
  })
})

describe("playback", () => {
  const scramAt = (speed: PlaybackSpeed) => {
    const engine = createEngine("critical")
    engine.send({ type: "setSpeed", speed })
    engine.send({ type: "scram" })
    return engine.snapshot()
  }

  it.each([
    [0, 0],
    [1, 1],
    [300, 1],
  ] as const)("at %i× is %i× after a scram", (before, after) => {
    expect(scramAt(before).speed).toBe(after)
  })

  it("logs the scram but not the drop to 1×", () => {
    expect(scramAt(300).log.map((entry) => entry.kind)).toEqual(["scram"])
  })

  it("drops in the middle of the clock's steps, so nothing is run past", () => {
    const engine = createEngine("cold-shutdown")
    // The period alarm comes on during a step, partway through what the clock owes
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    for (const bank of ["SA", "SB", "SC", "SD", "SE"] as const) {
      pull(engine, bank)
      run(engine, 300)
    }
    pull(engine, "sequence")
    engine.send({ type: "setSpeed", speed: 300 })
    const clock = createClock(engine)
    let calls = 0
    while (engine.snapshot().speed === 300) {
      expect(calls++).toBeLessThan(200)
      clock.advance(0.1)
    }
    const dropped = engine.snapshot()
    expect(dropped.alarms.map(({ id, state }) => [id, state])).toEqual([["short-period", "new"]])
    // What was left of the 30 s of that call is run at 1×, less than one step
    const raised = dropped.log.filter((entry) => entry.kind === "alarm")
    expect(raised[raised.length - 1]?.time).toBeCloseTo(dropped.plantTime, 6)
  })
})

describe("pressurizer relief or safety valve alarm", () => {
  it("comes on while a valve is open, and follows the alarm life cycle", () => {
    const came: boolean[] = []
    const protection = createProtection([], () => undefined)
    const state = () => protection.snapshot(calmReadings).alarms.map((other) => [other.id, other.state])
    came.push(protection.update({ ...calmReadings, pressurizerValveOpen: true }, false))
    expect(state()).toEqual([[VALVE_ALARM, "new"]])
    protection.acknowledge()
    came.push(protection.update({ ...calmReadings, pressurizerValveOpen: true }, false))
    expect(state()).toEqual([[VALVE_ALARM, "acknowledged"]])
    protection.update(calmReadings, false)
    expect(state()).toEqual([])
    came.push(protection.update({ ...calmReadings, pressurizerValveOpen: true }, false))
    protection.update(calmReadings, false)
    expect(state()).toEqual([[VALVE_ALARM, "cleared"]])
    expect(came).toEqual([true, false, true])
  })
})

describe("steam generator level warnings", () => {
  it.each([
    ["steam-generator-low", 24.9, 26.9, 27],
    ["steam-generator-high", 60.1, 58.1, 58],
  ] as const)("raises %s as a new warning, held up to its clearing point", (id, past, held, cleared) => {
    const protection = createProtection(["source-range"], () => undefined)
    const at = (steamGeneratorLevel: number) => {
      const came = protection.update({ ...calmReadings, steamGeneratorLevel }, false)
      return { came, lit: protection.snapshot(calmReadings).alarms.map((alarm) => alarm.id) }
    }
    expect(at(40)).toEqual({ came: false, lit: [] })
    // A new warning is what drops the playback speed to 1×
    expect(at(past)).toEqual({ came: true, lit: [id] })
    protection.acknowledge()
    expect(at(held)).toEqual({ came: false, lit: [id] })
    expect(at(cleared)).toEqual({ came: false, lit: [] })
  })
})

describe("RHR on, no heat-up", () => {
  const WARNING = "Alarm: RHR on, no heat-up"
  const startPumps = (engine: Engine, pumps: readonly number[]) => {
    for (const pump of pumps) engine.send({ type: "switchPump", pump, on: true })
    return run(engine, 0.1)
  }

  it("is not raised by the cold shutdown preset, nor by three pumps", () => {
    const engine = createEngine("cold-shutdown")
    expect(run(engine, 60).alarms).toEqual(AT_COLD_START)
    expect(startPumps(engine, [0, 1, 2]).alarms).toEqual(AT_COLD_START)
  })

  it("comes on with the fourth pump, is logged, drops the playback speed and ends with RHR off", () => {
    const engine = createEngine("cold-shutdown")
    startPumps(engine, [0, 1, 2])
    engine.send({ type: "setSpeed", speed: 60 })
    expect(startPumps(engine, [3]).speed).toBe(1)
    expect(alarm(engine, "rhr-on")).toBe("new")
    expect(texts(engine)).toContain(WARNING)
    engine.send({ type: "acknowledge" })
    expect(alarm(engine, "rhr-on")).toBe("acknowledged")
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    run(engine, 0.1)
    expect(alarm(engine, "rhr-on")).toBeUndefined()
  })

  it("stays as cleared when a pump stops before the acknowledge", () => {
    const engine = createEngine("cold-shutdown")
    startPumps(engine, [0, 1, 2, 3])
    engine.send({ type: "switchPump", pump: 2, on: false })
    run(engine, 0.1)
    expect(alarm(engine, "rhr-on")).toBe("cleared")
    engine.send({ type: "acknowledge" })
    expect(alarm(engine, "rhr-on")).toBeUndefined()
  })

  const switchRhr = (engine: Engine, on: boolean) => {
    engine.send({ type: "switchResidualHeatRemoval", on })
    return run(engine, 0.1)
  }
  // RHR out before the pumps, so that nothing is raised on the way
  const pumpsRunningRhrOut = () => {
    const engine = createEngine("cold-shutdown")
    switchRhr(engine, false)
    startPumps(engine, [0, 1, 2, 3])
    return engine
  }

  // Also what a heat-up sees when RHR is switched back on by mistake: accepted in #113
  it("is not raised by RHR taken into service with four pumps running", () => {
    const engine = pumpsRunningRhrOut()
    expect(switchRhr(engine, true).residualHeatRemoval).toBe(true)
    expect(run(engine, 60).alarms).toEqual(AT_COLD_START)
    expect(texts(engine)).not.toContain(WARNING)
  })

  // As while paused
  it("counts the order of the two actions with no step between them", () => {
    const engine = createEngine("cold-shutdown")
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchPump", pump, on: true })
    engine.send({ type: "switchResidualHeatRemoval", on: true })
    expect(run(engine, 0.1).alarms).toEqual(AT_COLD_START)
  })

  // Accepted in #113
  it("comes on when a pump is stopped and started again in a cooldown on RHR", () => {
    const engine = pumpsRunningRhrOut()
    switchRhr(engine, true)
    engine.send({ type: "switchPump", pump: 1, on: false })
    expect(run(engine, 0.1).alarms).toEqual(AT_COLD_START)
    startPumps(engine, [1])
    expect(alarm(engine, "rhr-on")).toBe("new")
  })

  it.each(["cold-shutdown", "hot-standby"] as const)("is not raised by loading %s", (preset) => {
    const engine = createEngine("cold-shutdown")
    startPumps(engine, [0, 1, 2, 3])
    engine.send({ type: "loadPreset", preset })
    expect(run(engine, 1).alarms).toEqual(preset === "cold-shutdown" ? AT_COLD_START : [])
  })

  it("judges the order from the loaded preset, not from what was before", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "loadPreset", preset: "cold-shutdown" })
    startPumps(engine, [0, 1, 2, 3])
    expect(alarm(engine, "rhr-on")).toBe("new")
  })
})

describe("the warning Coolant off programme", () => {
  // On the grid with the bypass shut, this many K off a reference of 296 °C
  const loaded = (off: number, changes: Partial<typeof calmReadings> = {}) => ({
    ...calmReadings,
    breakerClosed: true,
    bypassOpening: 0,
    referenceTemperature: 296,
    coolantAverage: 296 + off,
    ...changes,
  })
  const setup = () => {
    const protection = createProtection([], () => undefined)
    const on = (readings: typeof calmReadings) => {
      protection.update(readings, false)
      return protection
        .snapshot(readings)
        .alarms.some(({ id, state }) => id === "off-programme" && state !== "cleared")
    }
    return on
  }

  it.each([1, -1])("comes beyond 2.8 K and goes below 2.0 K, on the side %d", (side) => {
    const on = setup()

    expect(on(loaded(2.79 * side))).toBe(false)
    expect(on(loaded(2.9 * side))).toBe(true)
    expect(on(loaded(2.1 * side))).toBe(true)
    expect(on(loaded(1.9 * side))).toBe(false)
    expect(on(loaded(2.5 * side))).toBe(false)
  })

  it("is not watched with the breaker open or the bypass open", () => {
    const on = setup()

    expect(on(loaded(-5, { breakerClosed: false }))).toBe(false)
    expect(on(loaded(-5, { bypassOpening: 5 }))).toBe(false)
    expect(on(loaded(-5))).toBe(true)
    expect(on(loaded(-5, { breakerClosed: false }))).toBe(false)
  })

  it("does not come and go while the bypass hovers near shut", () => {
    const on = setup()

    // Not shut yet on the way down
    expect(on(loaded(-5, { bypassOpening: 0.5 }))).toBe(false)
    expect(on(loaded(-5, { bypassOpening: 0.4 }))).toBe(true)
    expect(on(loaded(-5, { bypassOpening: 0.9 }))).toBe(true)
    expect(on(loaded(-5, { bypassOpening: 1 }))).toBe(false)
    expect(on(loaded(-5, { bypassOpening: 0.9 }))).toBe(false)
  })
})

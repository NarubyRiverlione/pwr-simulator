import { resetColdStart } from "../../../sim/operators.ts"
import { describe, expect, it } from "vitest"
import { createEngine } from "../engine.ts"
import type { Command, Engine } from "../engine.ts"
import { PRESETS } from "../presets.ts"
import type { Bank, PresetId } from "../presets.ts"
import { createRodDrive } from "./drive.ts"
import type { RodSelection } from "./drive.ts"

const COLD = "WITHDRAWAL BLOCKED: COOLANT BELOW 288 °C"
const SHUTDOWN = "CONTROL BANKS BLOCKED: SHUTDOWN BANKS NOT OUT"
const SHUTDOWN_NAMES = ["SA", "SB", "SC", "SD", "SE"] as const

function engineAt(preset: PresetId = "hot-standby") {
  const engine = createEngine()
  engine.send({ type: "loadPreset", preset })
  // Cold shutdown starts tripped, and rods only move after a reset
  if (preset === "cold-shutdown") resetColdStart(engine)
  return engine
}

function run(engine: Engine, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 10); i++) engine.step()
}

function hold(engine: Engine, selection: RodSelection, direction: "in" | "out", seconds: number) {
  engine.send({ type: "selectRods", selection })
  const result = engine.send({ type: "moveRods", direction })
  run(engine, seconds)
  engine.send({ type: "releaseRods" })
  return result
}

// Long enough for any bank to travel the whole way
const FULL = 300

function shutdownOut(engine = engineAt()) {
  for (const bank of SHUTDOWN_NAMES) hold(engine, bank, "out", FULL)
  return engine
}

// Positions in steps withdrawn, the lowest group of each bank
const steps = (engine: Engine, bank: Bank) => (Math.min(...engine.snapshot().rods[bank]) / 100) * 228
const control = (engine: Engine) => (["A", "B", "C", "D"] as const).map((bank) => steps(engine, bank))
const expectControl = (engine: Engine, expected: number[]) => {
  for (const [i, value] of control(engine).entries()) expect(value).toBeCloseTo(expected[i] as number, 6)
}

// The rod drive alone, with no protection in the way: through the engine the short period block stops a full
// withdrawal, as nothing warms the core yet
function bench(): Engine {
  const plant = PRESETS["hot-standby"]
  const drive = createRodDrive(plant.rods, () => undefined, {
    scrammed: () => false,
    period: () => null,
    shortPeriodShown: () => false,
  })
  const send = (command: Command) => {
    if (command.type === "selectRods") return drive.select(command.selection)
    if (command.type === "moveRods") return drive.move(command.direction, plant)
    if (command.type === "setRodLatch") return drive.setLatching(command.on)
    if (command.type === "setRodSpeed") return drive.setFast(command.fast)
    return drive.release()
  }
  return { send, step: () => drive.step(plant), snapshot: drive.snapshot } as unknown as Engine
}

describe("selection", () => {
  it.each(["cold-shutdown", "hot-standby", "critical"] as const)("is empty after loading %s", (preset) => {
    const engine = engineAt()
    engine.send({ type: "selectRods", selection: "sequence" })
    engine.send({ type: "loadPreset", preset })
    expect(engine.snapshot()).toMatchObject({ rodSelection: null, lever: null })
  })

  it("moves nothing until something is selected, and says why", () => {
    const engine = engineAt()
    expect(engine.send({ type: "moveRods", direction: "out" })).toMatchObject({ ok: false })
    run(engine, 10)
    expect(engine.snapshot().rods.SA).toEqual([0, 0])
    expect(engine.snapshot().status).toContain("NO RODS SELECTED")
  })

  it.each(["E", "SC1", "A3", "toString", ""])("refuses to select '%s'", (selection) => {
    const engine = engineAt()
    expect(engine.send({ type: "selectRods", selection: selection as RodSelection })).toMatchObject({
      ok: false,
    })
    expect(engine.snapshot().rodSelection).toBeNull()
  })

  it("refuses an unknown lever direction", () => {
    const engine = engineAt()
    engine.send({ type: "selectRods", selection: "SA" })
    const command = { type: "moveRods", direction: "up" } as unknown as Command
    expect(engine.send(command)).toMatchObject({ ok: false })
  })
})

describe("rod speed", () => {
  it("moves shutdown banks 64 steps a minute and control banks 48", () => {
    const engine = engineAt()
    hold(engine, "SA", "out", 60)
    expect(steps(engine, "SA")).toBeCloseTo(64, 9)
    shutdownOut(engine)
    hold(engine, "D", "out", 60)
    expect(steps(engine, "D")).toBeCloseTo(48, 9)
    hold(engine, "D", "in", 30)
    expect(steps(engine, "D")).toBeCloseTo(24, 9)
  })

  it("stops at both ends of travel", () => {
    const engine = engineAt()
    hold(engine, "SC", "out", FULL)
    expect(engine.snapshot().rods.SC).toEqual([100])
    hold(engine, "SC", "in", FULL)
    expect(engine.snapshot().rods.SC).toEqual([0])
  })

  it("moves one group alone", () => {
    const engine = shutdownOut()
    hold(engine, "D2", "out", 60)
    const [first, second] = engine.snapshot().rods.D
    expect(first).toBe(0)
    expect(second).toBeCloseTo((48 / 228) * 100, 9)
  })

  it("moves only while the lever is held", () => {
    const engine = engineAt()
    hold(engine, "SA", "out", 30)
    const released = engine.snapshot().rods.SA
    run(engine, 30)
    expect(engine.snapshot().rods.SA).toEqual(released)
  })

  it("lets the lever go when another selection is made or a preset is loaded", () => {
    const engine = engineAt()
    engine.send({ type: "selectRods", selection: "SA" })
    engine.send({ type: "moveRods", direction: "out" })
    engine.send({ type: "selectRods", selection: "SB" })
    expect(engine.snapshot().lever).toBeNull()
    engine.send({ type: "moveRods", direction: "out" })
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    run(engine, 10)
    expect(engine.snapshot()).toMatchObject({ lever: null, rods: { SB: [0, 0] } })
  })
})

describe("shutdown banks first", () => {
  it.each(["sequence", "A", "D2"] as const)(
    "blocks withdrawing %s while a shutdown bank is not out",
    (selection) => {
      const engine = engineAt()
      for (const bank of SHUTDOWN_NAMES.slice(1)) hold(engine, bank, "out", FULL)
      hold(engine, "SA1", "out", FULL)
      expect(hold(engine, selection, "out", 60)).toEqual({ ok: false, reason: SHUTDOWN })
      expectControl(engine, [0, 0, 0, 0])
      expect(engine.snapshot().status).toEqual([SHUTDOWN])
    },
  )

  it("never blocks insertion", () => {
    const engine = shutdownOut()
    hold(engine, "A", "out", 60)
    hold(engine, "SA", "in", 60)
    expect(hold(engine, "A", "in", 30)).toEqual({ ok: true })
    expect(steps(engine, "A")).toBeCloseTo(24, 9)
    hold(engine, "sequence", "in", 30)
    expect(steps(engine, "A")).toBeCloseTo(0, 9)
  })

  it("reports nothing once all shutdown banks are out", () => {
    expect(shutdownOut().snapshot().status).toEqual([])
  })

  it("forgets a refusal at the next accepted command", () => {
    const engine = engineAt()
    engine.send({ type: "moveRods", direction: "out" })
    engine.send({ type: "releaseRods" })
    expect(engine.snapshot().status).toContain("NO RODS SELECTED")
    engine.send({ type: "selectRods", selection: "SA" })
    expect(engine.snapshot().status).toEqual([SHUTDOWN])
  })
})

describe("cold coolant", () => {
  it.each(["SA", "SC", "sequence", "B1"] as const)("blocks withdrawing %s", (selection) => {
    const engine = engineAt("cold-shutdown")
    expect(hold(engine, selection, "out", 60)).toEqual({ ok: false, reason: COLD })
    expect(engine.snapshot().rods.SA).toEqual([0, 0])
    expect(engine.snapshot().status).toContain(COLD)
  })

  it("does not block insertion", () => {
    expect(hold(engineAt("cold-shutdown"), "SA", "in", 1)).toEqual({ ok: true })
  })
})

describe("rod sequence", () => {
  // Steps out per bank after holding "out": 100 steps of overlap, the next bank joining at 128
  const table: [number, number[]][] = [
    [128, [128, 0, 0, 0]],
    [228, [228, 100, 0, 0]],
    [256, [228, 128, 0, 0]],
    [356, [228, 228, 100, 0]],
    [484, [228, 228, 228, 100]],
    [612, [228, 228, 228, 228]],
  ]

  it("withdraws A, B, C, D with overlap and inserts in reverse", () => {
    const engine = shutdownOut(bench())
    engine.send({ type: "selectRods", selection: "sequence" })
    engine.send({ type: "moveRods", direction: "out" })
    let travelled = 0
    // The lead bank moves one step every 1.25 s
    for (const [distance, expected] of table) {
      run(engine, (distance - travelled) * 1.25)
      travelled = distance
      expectControl(engine, expected)
    }
    engine.send({ type: "moveRods", direction: "in" })
    for (const [distance, expected] of [...table].reverse().slice(1)) {
      run(engine, (travelled - distance) * 1.25)
      travelled = distance
      expectControl(engine, expected)
    }
  })

  it("applies to wherever the rods are", () => {
    const engine = shutdownOut()
    hold(engine, "B", "out", FULL)
    hold(engine, "sequence", "out", 75)
    expectControl(engine, [60, 228, 0, 0])
    hold(engine, "sequence", "in", 75)
    expectControl(engine, [60, 168, 0, 0])
  })
})

describe("next group advice", () => {
  const next = (engine: Engine) => engine.snapshot().nextGroup

  it("follows the preferred order", () => {
    const engine = bench()
    expect(next(engine)).toBe("NEXT: SHUTDOWN BANKS")
    shutdownOut(engine)
    expect(next(engine)).toBe("NEXT: A")
    hold(engine, "sequence", "out", 160)
    expect(next(engine)).toBe("NEXT: A + B")
    hold(engine, "sequence", "out", 125)
    expect(next(engine)).toBe("NEXT: B")
    hold(engine, "sequence", "out", FULL * 3)
    expect(next(engine)).toBe("")
  })

  it("names the group that is behind", () => {
    const engine = shutdownOut()
    hold(engine, "A2", "out", 30)
    expect(next(engine)).toBe("NEXT: A1")
    hold(engine, "A1", "out", 30)
    expect(next(engine)).toBe("NEXT: A")
    hold(engine, "A", "out", FULL)
    hold(engine, "B1", "out", 30)
    expect(next(engine)).toBe("NEXT: B2")
  })

  it("counts groups within one step as level", () => {
    const engine = shutdownOut()
    hold(engine, "A2", "out", 1.2)
    expect(next(engine)).toBe("NEXT: A")
  })

  it("is blank while rods are being inserted and never changes the selection", () => {
    const engine = shutdownOut()
    hold(engine, "A", "out", 30)
    engine.send({ type: "moveRods", direction: "in" })
    expect(next(engine)).toBe("")
    engine.send({ type: "releaseRods" })
    expect(next(engine)).toBe("NEXT: A")
    expect(engine.snapshot().rodSelection).toBe("A")
  })
})

describe("moving groups", () => {
  function moveFor(engine: Engine, selection: RodSelection, direction: "in" | "out", seconds: number) {
    engine.send({ type: "selectRods", selection })
    engine.send({ type: "moveRods", direction })
    run(engine, seconds)
    return engine.snapshot().moving
  }

  it("names the groups that move until they have finished their step", () => {
    const engine = engineAt()
    expect(moveFor(engine, "SA1", "out", 1)).toEqual(["SA1"])
    engine.send({ type: "releaseRods" })
    expect(engine.snapshot()).toMatchObject({ lever: null, moving: ["SA1"], movingOut: ["SA1"] })
    run(engine, 2)
    expect(engine.snapshot().moving).toEqual([])
  })

  it("is empty at the end of travel and when withdrawal is blocked", () => {
    expect(moveFor(engineAt(), "SA", "in", 1)).toEqual([])
    expect(moveFor(engineAt(), "A1", "out", 1)).toEqual([])
    expect(moveFor(bench(), "SC", "out", FULL)).toEqual([])
  })

  it("names the rods dropping in a scram", () => {
    const engine = engineAt()
    hold(engine, "SB", "out", 30)
    engine.send({ type: "scram" })
    engine.step()
    expect(engine.snapshot().moving).toEqual(["SB1", "SB2"])
    run(engine, 5)
    expect(engine.snapshot().moving).toEqual([])
  })
})

describe("rod speed", () => {
  function percentAfter(fast: boolean, direction: "in" | "out" = "out") {
    const engine = engineAt()
    hold(engine, "SC", "out", 90)
    engine.send({ type: "setRodSpeed", fast })
    engine.send({ type: "moveRods", direction })
    // Past the first 0.3 s, in which a press on fast waits on its first step
    run(engine, 1)
    const from = engine.snapshot().rods.SC[0] as number
    run(engine, 5)
    return (engine.snapshot().rods.SC[0] as number) - from
  }

  it("moves the rods ten times as far on fast, both ways", () => {
    expect(percentAfter(true)).toBeCloseTo(percentAfter(false) * 10, 6)
    expect(percentAfter(true, "in")).toBeCloseTo(percentAfter(false, "in") * 10, 6)
  })

  it("is normal until switched, and again after loading a preset", () => {
    const engine = engineAt()
    expect(engine.snapshot().fastRods).toBe(false)
    engine.send({ type: "setRodSpeed", fast: true })
    engine.send({ type: "setRodSpeed", fast: true })
    expect(engine.snapshot().fastRods).toBe(true)
    expect(engine.snapshot().log.filter((entry) => entry.text === "Rod speed fast, 10×")).toHaveLength(1)
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    expect(engine.snapshot().fastRods).toBe(false)
  })
})

describe("latching lever", () => {
  function latched(selection: RodSelection, direction: "in" | "out", engine = engineAt()) {
    engine.send({ type: "setRodLatch", on: true })
    engine.send({ type: "selectRods", selection })
    engine.send({ type: "moveRods", direction })
    engine.send({ type: "releaseRods" })
    return engine
  }
  const at = (engine: Engine, bank: "SA" | "SC" = "SC") => engine.snapshot().rods[bank][0] as number

  it("keeps the rods moving after it is let go, until it is pressed again", () => {
    const engine = latched("SC", "out")
    run(engine, 5)
    expect(engine.snapshot()).toMatchObject({ lever: "out", moving: ["SC"] })
    engine.send({ type: "moveRods", direction: "out" })
    run(engine, 2)
    const stopped = at(engine)
    run(engine, 5)
    expect(at(engine)).toBe(stopped)
    expect(engine.snapshot().lever).toBeNull()
  })

  it.each([{ type: "stopRods" }, { type: "setRodLatch", on: false }] as const)(
    "stops on $type",
    (command) => {
      const engine = latched("SC", "out")
      engine.send(command)
      run(engine, 2)
      expect(engine.snapshot()).toMatchObject({ lever: null, moving: [] })
    },
  )

  it("lets go at the end of travel", () => {
    const engine = latched("SC", "out", bench())
    run(engine, FULL)
    expect(at(engine)).toBe(100)
    expect(engine.snapshot().lever).toBeNull()
  })

  it("lets go at a block, so the rods do not start again by themselves", () => {
    let period: number | null = null
    const plant = PRESETS["hot-standby"]
    const drive = createRodDrive(plant.rods, () => undefined, {
      scrammed: () => false,
      period: () => period,
      shortPeriodShown: () => false,
    })
    drive.setLatching(true)
    drive.select("SC")
    drive.move("out", plant)
    drive.step(plant)
    period = 10
    drive.step(plant)
    expect(drive.snapshot().lever).toBeNull()
    expect(drive.pullingOut()).toBe(false)
  })

  it("is not latched when the withdrawal is refused", () => {
    const engine = latched("A1", "out")
    expect(engine.snapshot().lever).toBeNull()
  })

  it("is released by a scram at once, so it stays released after a reset without a step", () => {
    const engine = engineAt()
    engine.send({ type: "setSpeed", speed: 0 })
    engine.send({ type: "setRodLatch", on: true })
    engine.send({ type: "selectRods", selection: "SA" })
    engine.send({ type: "moveRods", direction: "out" })
    engine.send({ type: "scram" })
    expect(engine.send({ type: "resetScram" })).toEqual({ ok: true })
    expect(engine.snapshot().lever).toBeNull()
    run(engine, 30)
    expect(engine.snapshot()).toMatchObject({ lever: null, moving: [] })
    expect(engine.snapshot().rods.SA).toEqual([0, 0])
    engine.send({ type: "moveRods", direction: "out" })
    run(engine, 5)
    expect(at(engine, "SA")).toBeGreaterThan(0)
  })

  it("keeps the pull on the lever through a scram, until it is let go", () => {
    let scrammed = false
    const plant = PRESETS["hot-standby"]
    const drive = createRodDrive(plant.rods, () => undefined, {
      scrammed: () => scrammed,
      period: () => null,
      shortPeriodShown: () => false,
    })
    drive.select("SC")
    drive.move("out", plant)
    scrammed = true
    drive.takeLever()
    expect(drive.pullingOut()).toBe(true)
    drive.step(plant)
    drive.takeLever()
    drive.step(plant)
    expect(drive.pullingOut()).toBe(true)
    drive.release()
    expect(drive.pullingOut()).toBe(false)
  })

  // The drive with a scram that can be set and lifted, and the latched lever put on out and still held
  function scrammable() {
    let scrammed = false
    const plant = PRESETS["hot-standby"]
    const drive = createRodDrive(plant.rods, () => undefined, {
      scrammed: () => scrammed,
      period: () => null,
      shortPeriodShown: () => false,
    })
    drive.setLatching(true)
    drive.select("SC")
    drive.move("out", plant)
    drive.step(plant)
    return {
      drive,
      scram: () => {
        scrammed = true
        drive.takeLever()
      },
      reset: () => {
        scrammed = false
      },
      step: () => drive.step(plant),
    }
  }

  it("counts as a pull after it is let go, while nothing scrams", () => {
    const { drive, step } = scrammable()
    drive.release()
    step()
    expect(drive.pullingOut()).toBe(true)
  })

  it("no longer counts as a pull after a scram, when it was let go before", () => {
    const { drive, scram, reset, step } = scrammable()
    drive.release()
    scram()
    expect(drive.pullingOut()).toBe(false)
    step()
    drive.takeLever()
    reset()
    step()
    expect(drive.pullingOut()).toBe(false)
  })

  it("counts as a pull through a scram while held, until it is let go", () => {
    const { drive, scram, step } = scrammable()
    scram()
    step()
    drive.takeLever()
    expect(drive.pullingOut()).toBe(true)
    drive.release()
    expect(drive.pullingOut()).toBe(false)
  })

  it("counts as a pull after the reset while still held, until it is let go", () => {
    const { drive, scram, reset, step } = scrammable()
    scram()
    step()
    reset()
    step()
    expect(drive.pullingOut()).toBe(true)
    drive.release()
    expect(drive.pullingOut()).toBe(false)
  })

  it("springs back again after loading a preset", () => {
    const engine = latched("SC", "out")
    engine.send({ type: "loadPreset", preset: "hot-standby" })
    expect(engine.snapshot().latching).toBe(false)
  })
})

describe("whole steps", () => {
  // Steps withdrawn of every group
  const all = (engine: Engine) =>
    Object.values(engine.snapshot().rods)
      .flat()
      .map((percent) => (percent / 100) * 228)
  const expectWhole = (engine: Engine) => {
    for (const value of all(engine)) expect(value).toBeCloseTo(Math.round(value), 9)
  }
  const at = (engine: Engine, bank: Bank, group = 0) =>
    ((engine.snapshot().rods[bank][group] as number) / 100) * 228

  function press(engine: Engine, selection: RodSelection, direction: "in" | "out" = "out") {
    engine.send({ type: "selectRods", selection })
    return engine.send({ type: "moveRods", direction })
  }

  // Ready to move anything both ways: shutdown banks out, control banks part of the way, at this speed
  function ready(fast: boolean) {
    const engine = bench()
    engine.send({ type: "setRodSpeed", fast: true })
    for (const bank of SHUTDOWN_NAMES) hold(engine, bank, "out", 30)
    hold(engine, "sequence", "out", 20)
    run(engine, 1)
    engine.send({ type: "setRodSpeed", fast })
    return engine
  }

  it.each(["cold-shutdown", "hot-standby", "critical", "power-1", "power-10", "power-100"] as const)(
    "starts %s on them",
    (preset) => expectWhole(engineAt(preset)),
  )

  it.each([false, true])("is where rods come to rest after letting go, fast: %s", (fast) => {
    // Let go after every number of engine steps that a rod step can take
    for (const selection of ["sequence", "A", "B1", "SA", "SE"] as const)
      for (const direction of ["in", "out"] as const)
        for (let steps = 1; steps <= 14; steps++) {
          const engine = ready(fast)
          if (selection.startsWith("S") && direction === "out") hold(engine, selection, "in", 3)
          hold(engine, selection, direction, steps / 10)
          run(engine, 2)
          expectWhole(engine)
          expect(engine.snapshot().moving).toEqual([])
        }
  })

  it.each([0, 0.1, 0.5])("moves exactly one step on a tap of %s s, both ways", (seconds) => {
    for (const selection of ["SA", "D2"] as const) {
      const engine = selection === "SA" ? engineAt() : shutdownOut()
      hold(engine, selection, "out", seconds)
      run(engine, 3)
      expect(at(engine, selection === "SA" ? "SA" : "D", selection === "SA" ? 0 : 1)).toBeCloseTo(1, 9)
      hold(engine, selection, "in", seconds)
      run(engine, 3)
      expect(at(engine, selection === "SA" ? "SA" : "D", selection === "SA" ? 0 : 1)).toBeCloseTo(0, 9)
    }
  })

  it("finishes the step before turning round, and never goes back", () => {
    const engine = engineAt()
    press(engine, "SA")
    run(engine, 0.3)
    engine.send({ type: "moveRods", direction: "in" })
    let highest = 0
    for (let i = 0; i < 9; i++) {
      run(engine, 0.1)
      const now = at(engine, "SA")
      expect(now).toBeGreaterThanOrEqual(highest)
      highest = now
      if (now === 1) break
    }
    expect(highest).toBeCloseTo(1, 9)
    run(engine, 0.1)
    expect(at(engine, "SA")).toBeLessThan(1)
    engine.send({ type: "releaseRods" })
    run(engine, 2)
    expect(at(engine, "SA")).toBeCloseTo(0, 9)
  })

  it("finishes the step of the rods left behind while others move", () => {
    const engine = engineAt()
    press(engine, "SA")
    run(engine, 0.3)
    press(engine, "SB")
    run(engine, 0.3)
    expect(engine.snapshot().moving).toEqual(["SA1", "SA2", "SB1", "SB2"])
    expect(engine.snapshot().movingOut).toEqual(["SA1", "SA2", "SB1", "SB2"])
    engine.send({ type: "releaseRods" })
    run(engine, 2)
    for (const bank of ["SA", "SB"] as const) expect(at(engine, bank)).toBeCloseTo(1, 9)
  })

  it.each([{ type: "stopRods" }, { type: "setRodLatch", on: false }] as const)(
    "finishes the step when a latched lever is let go by $type",
    (command) => {
      const engine = engineAt()
      engine.send({ type: "setRodLatch", on: true })
      press(engine, "SC")
      engine.send({ type: "releaseRods" })
      run(engine, 0.3)
      engine.send(command)
      expect(engine.snapshot().moving).toEqual(["SC"])
      run(engine, 2)
      expectWhole(engine)
      expect(at(engine, "SC")).toBeCloseTo(1, 9)
    },
  )

  it.each([false, true])("finishes the step under a block that appears, latched: %s", (latch) => {
    let period: number | null = null
    const plant = PRESETS["hot-standby"]
    const drive = createRodDrive(plant.rods, () => undefined, {
      scrammed: () => false,
      period: () => period,
      shortPeriodShown: () => false,
    })
    const stepsOut = () => ((drive.positions().SC[0] as number) / 100) * 228
    drive.setLatching(latch)
    drive.select("SC")
    drive.move("out", plant)
    drive.step(plant)
    period = 10
    for (let i = 0; i < 30; i++) drive.step(plant)
    expect(stepsOut()).toBeCloseTo(1, 9)
  })

  it("does not move on a press that a block reaches first", () => {
    let period: number | null = null
    const plant = PRESETS["hot-standby"]
    const drive = createRodDrive(plant.rods, () => undefined, {
      scrammed: () => false,
      period: () => period,
      shortPeriodShown: () => false,
    })
    drive.select("SC")
    drive.move("out", plant)
    drive.release()
    period = 10
    drive.step(plant)
    expect(drive.positions().SC).toEqual([0])
  })

  it("drops rods from between two steps in a scram", () => {
    const engine = engineAt()
    press(engine, "SA")
    run(engine, 30.3)
    engine.send({ type: "scram" })
    run(engine, 5)
    expect(all(engine).every((value) => value === 0)).toBe(true)
    expect(engine.snapshot().movingOut).toEqual([])
  })
})

describe("event log", () => {
  it("has one entry for one held lever movement, naming the rods, and none for selecting them", () => {
    const engine = engineAt()
    engine.send({ type: "selectRods", selection: "sequence" })
    engine.send({ type: "selectRods", selection: "SA" })
    engine.send({ type: "selectRods", selection: "SA" })
    engine.send({ type: "moveRods", direction: "out" })
    run(engine, 5)
    engine.send({ type: "moveRods", direction: "out" })
    run(engine, 5)
    engine.send({ type: "releaseRods" })
    expect(engine.snapshot().log.map((entry) => entry.text)).toEqual([
      "Loaded preset: Hot standby",
      "Rods out: SA",
    ])
  })
})

describe("taps", () => {
  const at = (engine: Engine, bank: Bank, group = 0) =>
    ((engine.snapshot().rods[bank][group] as number) / 100) * 228

  // A press let go after this many engine steps
  function tap(engine: Engine, direction: "in" | "out" = "out", engineSteps = 0) {
    const result = engine.send({ type: "moveRods", direction })
    for (let i = 0; i < engineSteps; i++) engine.step()
    engine.send({ type: "releaseRods" })
    return result
  }

  function selecting(selection: RodSelection, fast = false, engine = engineAt()) {
    engine.send({ type: "setRodSpeed", fast })
    engine.send({ type: "selectRods", selection })
    return engine
  }

  // Shutdown banks out and the sequence some way out
  function controlReady(fast: boolean) {
    const engine = bench()
    engine.send({ type: "setRodSpeed", fast: true })
    for (const bank of SHUTDOWN_NAMES) hold(engine, bank, "out", 30)
    hold(engine, "sequence", "out", 5)
    run(engine, 1)
    engine.send({ type: "setRodSpeed", fast })
    return engine
  }

  it.each([
    [false, 0],
    [false, 1],
    [false, 2],
    [true, 0],
    [true, 1],
    [true, 2],
  ])("moves exactly one step, fast: %s, let go after %i engine steps", (fast, engineSteps) => {
    const shutdown = selecting("SA", fast)
    tap(shutdown, "out", engineSteps)
    run(shutdown, 3)
    expect(at(shutdown, "SA")).toBeCloseTo(1, 9)

    const control = selecting("A", fast, controlReady(fast))
    const from = at(control, "A")
    tap(control, "out", engineSteps)
    run(control, 3)
    expect(at(control, "A")).toBeCloseTo(from + 1, 9)
  })

  it("keeps the rods moving on fast while the press is held beyond 0.3 s", () => {
    const engine = selecting("SA", true)
    engine.send({ type: "moveRods", direction: "out" })
    run(engine, 2)
    const held = at(engine, "SA")
    expect(held).toBeGreaterThan(15)
    run(engine, 1)
    expect(at(engine, "SA")).toBeGreaterThan(held + 9)
    engine.send({ type: "releaseRods" })
    run(engine, 2)
    expect(at(engine, "SA")).toBeCloseTo(Math.round(at(engine, "SA")), 9)
    expect(engine.snapshot().moving).toEqual([])
  })

  it.each([0, 1])("carries out every tap 0.3 s apart, each spanning %i engine steps", (engineSteps) => {
    for (const [second, expected] of [
      ["in", 0],
      ["out", 2],
    ] as const) {
      const engine = selecting("SA")
      tap(engine, "out", engineSteps)
      run(engine, 0.3 - engineSteps / 10)
      tap(engine, second, engineSteps)
      run(engine, 3)
      expect(at(engine, "SA")).toBeCloseTo(expected, 9)
    }
  })

  it("gives a step of its own to a longer press made while the rods finish an earlier one", () => {
    const engine = selecting("SA")
    tap(engine)
    run(engine, 0.1)
    tap(engine, "out", 4)
    run(engine, 3)
    expect(at(engine, "SA")).toBeCloseTo(2, 9)
  })

  it.each([
    { type: "moveRods", direction: "out" },
    { type: "setRodLatch", on: false },
    { type: "stopRods" },
  ] as const)(
    "moves nothing when a latched press is cancelled by $type before the next engine step",
    (cancel) => {
      const engine = selecting("SA")
      engine.send({ type: "setRodLatch", on: true })
      tap(engine)
      engine.send(cancel)
      run(engine, 3)
      expect(at(engine, "SA")).toBe(0)
    },
  )

  it("clears waiting taps on stopRods, but finishes the step that has started", () => {
    const engine = selecting("SA")
    tap(engine)
    tap(engine)
    tap(engine)
    run(engine, 0.1)
    engine.send({ type: "stopRods" })
    run(engine, 5)
    expect(at(engine, "SA")).toBeCloseTo(1, 9)
  })

  it.each(["SB", "A", "sequence"] as const)("moves SA on its tap although %s is selected next", (next) => {
    const engine = selecting("SA")
    tap(engine)
    engine.send({ type: "selectRods", selection: next })
    run(engine, 3)
    expect(at(engine, "SA")).toBeCloseTo(1, 9)
  })

  it("does not make a tap wait for rods it does not move", () => {
    const engine = selecting("SA")
    tap(engine)
    tap(engine)
    engine.send({ type: "selectRods", selection: "SB" })
    tap(engine)
    run(engine, 0.3)
    expect(at(engine, "SB")).toBeGreaterThan(0)
    run(engine, 3)
    expect([at(engine, "SA"), at(engine, "SB")].map(Math.round)).toEqual([2, 1])
  })

  it("lets a tap at the end of travel pass", () => {
    const engine = selecting("SA")
    tap(engine, "in")
    tap(engine, "out")
    run(engine, 0.1)
    expect(at(engine, "SA")).toBeGreaterThan(0)
  })

  it("clears waiting taps in a scram, even one reset before the next engine step", () => {
    const engine = selecting("SA")
    tap(engine)
    engine.send({ type: "scram" })
    expect(engine.send({ type: "resetScram" })).toEqual({ ok: true })
    run(engine, 3)
    expect(at(engine, "SA")).toBe(0)
  })

  it("does not queue the press held when a scram comes", () => {
    const engine = selecting("SA")
    engine.send({ type: "moveRods", direction: "out" })
    engine.send({ type: "scram" })
    engine.send({ type: "releaseRods" })
    engine.send({ type: "resetScram" })
    run(engine, 3)
    expect(at(engine, "SA")).toBe(0)
  })

  it("runs no tap made before a scram after the reset", () => {
    const engine = selecting("SA")
    tap(engine)
    tap(engine)
    run(engine, 0.3)
    engine.send({ type: "scram" })
    run(engine, 5)
    engine.send({ type: "resetScram" })
    run(engine, 3)
    expect(at(engine, "SA")).toBe(0)
  })

  it("drops waiting Out taps under a block, and does not run them once it lifts", () => {
    let period: number | null = null
    const plant = PRESETS["hot-standby"]
    const drive = createRodDrive(plant.rods, () => undefined, {
      scrammed: () => false,
      period: () => period,
      shortPeriodShown: () => false,
    })
    const stepsOut = () => ((drive.positions().SC[0] as number) / 100) * 228
    drive.select("SC")
    for (let i = 0; i < 3; i++) {
      drive.move("out", plant)
      drive.release()
    }
    drive.step(plant)
    period = 10
    for (let i = 0; i < 30; i++) drive.step(plant)
    period = null
    for (let i = 0; i < 30; i++) drive.step(plant)
    expect(stepsOut()).toBeCloseTo(1, 9)
    // In taps are never blocked
    period = 10
    drive.move("in", plant)
    drive.release()
    for (let i = 0; i < 30; i++) drive.step(plant)
    expect(stepsOut()).toBeCloseTo(0, 9)
  })

  it("does not withdraw a control bank while a tap takes a shutdown bank in", () => {
    const engine = shutdownOut(bench())
    selecting("SA", false, engine)
    tap(engine, "in")
    engine.send({ type: "selectRods", selection: "A" })
    tap(engine, "out")
    run(engine, 3)
    expect(at(engine, "A")).toBe(0)
    expect(at(engine, "SA")).toBeCloseTo(227, 9)
  })

  it("keeps a held lever waiting behind the taps on its rods", () => {
    const engine = selecting("SA")
    tap(engine)
    tap(engine)
    engine.send({ type: "moveRods", direction: "in" })
    run(engine, 0.5)
    expect(at(engine, "SA")).toBeGreaterThan(0)
    run(engine, 5)
    expect(at(engine, "SA")).toBe(0)
  })

  it("keeps the alarm of a refused withdrawal while the latched lever is held", () => {
    const engine = selecting("SA", false, engineAt("cold-shutdown"))
    engine.send({ type: "setRodLatch", on: true })
    engine.send({ type: "moveRods", direction: "out" })
    const alarmed = () =>
      engine.snapshot().alarms.some(({ id, state }) => id === "coolant-cold" && state !== "cleared")
    run(engine, 5)
    expect(alarmed()).toBe(true)
    engine.send({ type: "releaseRods" })
    expect(alarmed()).toBe(false)
  })

  it.each([false, true])(
    "keeps the cold alarm through a scram while the lever is held, latched: %s",
    (latch) => {
      const engine = selecting("SA", false, engineAt("cold-shutdown"))
      engine.send({ type: "setRodLatch", on: latch })
      engine.send({ type: "moveRods", direction: "out" })
      const alarmed = () =>
        engine.snapshot().alarms.some(({ id, state }) => id === "coolant-cold" && state !== "cleared")
      engine.send({ type: "scram" })
      expect(alarmed()).toBe(true)
      run(engine, 5)
      expect(alarmed()).toBe(true)
      engine.send({ type: "releaseRods" })
      expect(alarmed()).toBe(false)
    },
  )
})

describe("the rod positions", () => {
  it("come as a new set when rods move, and a set given out never changes", () => {
    const plant = PRESETS["hot-standby"]
    const drive = createRodDrive(plant.rods, () => undefined, {
      scrammed: () => false,
      period: () => null,
      shortPeriodShown: () => false,
    })
    drive.select("SC")
    const before = drive.positions()
    drive.move("out", plant)
    drive.step(plant)
    expect(drive.positions()).not.toBe(before)
    expect(before.SC).toEqual([0])
  })
})

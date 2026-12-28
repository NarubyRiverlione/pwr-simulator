import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Command, Engine, Snapshot } from "./engine.ts"
import { createStartUpFeedPump } from "./startUpFeedPump.ts"
import type { StartUpFeedSwitch, StartUpFeedWatch } from "./startUpFeedPump.ts"

const QUIET: StartUpFeedWatch = { levelLow: false, feedPumpsLost: false, levelHigh: false }
const LOW = { ...QUIET, levelLow: true }
const LOST = { ...QUIET, feedPumpsLost: true }

const STARTED = "Start-up feed pump started from standby"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

// Runs a second at a time until it is so, for at most an hour
const until = (engine: Engine, so: (now: Snapshot) => boolean) => {
  let now = engine.snapshot()
  for (let second = 0; second < 3600 && !so(now); second++) now = run(engine, 1)
  expect(so(now)).toBe(true)
  return now
}

const send = (engine: Engine, ...commands: Command[]) => commands.map((command) => engine.send(command))

const startUp = (position: StartUpFeedSwitch): Command => ({ type: "switchStartUpFeedPump", position })
const MANUAL: Command = { type: "setStartUpFeedMode", mode: "manual" }
const stopFeedPump: Command = { type: "switchFeedPump", pump: 0, on: false }
const stopCondensatePump: Command = { type: "switchCondensatePump", pump: 0, on: false }

const texts = (now: Snapshot) => now.log.map(({ text }) => text)
const lowLevel = (now: Snapshot) => now.steamGeneratorLevel < 11.5

describe("the start-up feed pump on standby", () => {
  it.each([
    ["the low level", LOW],
    ["the loss of the feed pumps", LOST],
  ])("starts at %s, and runs on until it is switched", (_, cause) => {
    const log: string[] = []
    const pump = createStartUpFeedPump("standby", (text) => log.push(text))
    expect(pump.watch(cause)).toBe(true)
    expect(pump.running()).toBe(true)
    expect(log).toEqual([STARTED])
    expect(pump.watch(QUIET)).toBe(false)
    pump.switch("standby")
    expect(pump.running()).toBe(true)
    pump.switch("off")
    expect(pump.running()).toBe(false)
  })

  it("does not start on OFF, nor while the level is high", () => {
    const off = createStartUpFeedPump("off")
    expect(off.watch({ ...LOW, feedPumpsLost: true })).toBe(false)
    expect(off.running()).toBe(false)
    const held = createStartUpFeedPump("standby")
    expect(held.watch({ ...LOST, levelHigh: true })).toBe(false)
    expect(held.running()).toBe(false)
  })

  it("stands by after the trip on high level, whether it was on or had started", () => {
    for (const position of ["on", "standby"] as const) {
      const pump = createStartUpFeedPump(position)
      pump.watch(LOW)
      pump.trip()
      expect(pump.position()).toBe("standby")
      expect(pump.running()).toBe(false)
    }
    const off = createStartUpFeedPump("off")
    off.trip()
    expect(off.position()).toBe("off")
  })

  it("on ON asks for automatic flow once each time the level drops low", () => {
    const pump = createStartUpFeedPump("on")
    expect(pump.watch(LOW)).toBe(true)
    expect(pump.watch(LOW)).toBe(false)
    expect(pump.watch(QUIET)).toBe(false)
    expect(pump.watch(LOW)).toBe(true)
  })

  it("stands by in the power presets", () => {
    for (const preset of ["power-10", "power-100"] as const)
      expect(createEngine(preset).snapshot().startUpFeedSwitch).toBe("standby")
    expect(createEngine("hot-standby").snapshot().startUpFeedSwitch).toBe("on")
    expect(createEngine("cold-shutdown").snapshot().startUpFeedSwitch).toBe("off")
  })
})

describe("the feedwater lost at 10 % power", () => {
  it("starts it as the deaerator level trips the feed pumps, its flow automatic", () => {
    const engine = createEngine("power-10")
    send(engine, MANUAL, stopCondensatePump)
    const now = until(engine, (s) => s.feedPumpsTripped !== null)
    expect(now.startUpFeedPump).toBe(true)
    expect(now.startUpFeedSwitch).toBe("standby")
    expect(now.startUpFeedMode).toBe("automatic")
    expect(texts(now)).toContain(STARTED)
    expect(run(engine, 60).startUpFeedFlow).toBeGreaterThan(0)
  })

  it("does not start it at once with the feed pumps stopped by hand, but at the low level", () => {
    const engine = createEngine("power-10")
    send(engine, MANUAL, stopFeedPump)
    expect(run(engine, 30).startUpFeedPump).toBe(false)
    const now = until(engine, (s) => s.startUpFeedPump)
    expect(lowLevel(now)).toBe(true)
    expect(now.startUpFeedMode).toBe("automatic")
  })

  it("never starts it on OFF", () => {
    const engine = createEngine("power-10")
    send(engine, startUp("off"), stopFeedPump)
    until(engine, lowLevel)
    const later = run(engine, 10)
    expect(later.startUpFeedPump).toBe(false)
    expect(texts(later)).not.toContain(STARTED)
  })

  it("puts the flow of a pump on ON in automatic once, and lets the operator take it back", () => {
    const engine = createEngine("power-10")
    send(engine, startUp("on"), MANUAL, stopFeedPump)
    const now = until(engine, (s) => s.startUpFeedMode === "automatic")
    expect(lowLevel(now)).toBe(true)
    send(engine, MANUAL)
    const later = run(engine, 10)
    expect(lowLevel(later)).toBe(true)
    expect(later.startUpFeedMode).toBe("manual")
  })
})

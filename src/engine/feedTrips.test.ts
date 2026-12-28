import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Command, Engine, Snapshot } from "./engine.ts"
import { createFeedTrips } from "./feedTrips.ts"

const NONE = { feed: false, startUp: false }
const FEED = { feed: true, startUp: false }
const START_UP = { feed: false, startUp: true }

const at = (steamGenerator: number, deaerator = 50) => ({ steamGenerator, deaerator })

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

const refused = (reason: string) => ({ ok: false, reason })

const feedPump = (pump: number, on: boolean): Command => ({ type: "switchFeedPump", pump, on })
const startUp = (on: boolean): Command => ({
  type: "switchStartUpFeedPump",
  position: on ? "on" : "off",
})
const valve = (percent: number): Command => ({ type: "setFeedwaterValveOpening", percent })
const MANUAL: Command = { type: "setFeedwaterValveMode", mode: "manual" }

const alarm = (now: Snapshot) => now.alarms.find(({ id }) => id === "feed-pumps-tripped")

describe("feed pump trips", () => {
  it("trips above 69 % of the steam generator level and clears below 60 %", () => {
    const trips = createFeedTrips()
    expect(trips.step(at(69), FEED)).toEqual({ high: false, low: false })
    expect(trips.step(at(69.1), FEED)).toEqual({ high: true, low: false })
    expect(trips.step(at(60.1), NONE)).toEqual({ high: false, low: false })
    expect(trips.highBlock()).toBe("steam generator level high")
    trips.step(at(60), NONE)
    expect(trips.highBlock()).toBeNull()
    expect(trips.feedBlock()).toBeNull()
  })

  it("trips below 10 % of the deaerator level and clears from 12 %", () => {
    const trips = createFeedTrips()
    expect(trips.step(at(44, 10), FEED).low).toBe(false)
    expect(trips.step(at(44, 9.9), FEED).low).toBe(true)
    trips.step(at(44, 11.9), NONE)
    expect(trips.feedBlock()).toBe("deaerator level low")
    expect(trips.highBlock()).toBeNull()
    trips.step(at(44, 12), NONE)
    expect(trips.feedBlock()).toBeNull()
  })

  it("warns only when a running pump is stopped, the start-up feed pump counting for the high level", () => {
    for (const [levels, running, warns] of [
      [at(70), NONE, false],
      [at(70), START_UP, true],
      [at(44, 5), START_UP, false],
      [at(44, 5), FEED, true],
    ] as const) {
      const trips = createFeedTrips()
      trips.step(levels, running)
      expect(trips.warning() !== null).toBe(warns)
    }
  })

  it("keeps the warning after the cause has gone until a pump runs again", () => {
    const trips = createFeedTrips()
    trips.step(at(70, 5), FEED)
    expect(trips.warning()).toBe("steam generator level high, deaerator level low")
    trips.step(at(50), NONE)
    expect(trips.warning()).toBe("steam generator level high, deaerator level low")
    trips.step(at(50), START_UP)
    expect(trips.warning()).toBeNull()
  })
})

describe("the trip on high steam generator level", () => {
  // Fed more than is steamed, by the valve and the start-up feed pump
  const tripped = () => {
    const engine = createEngine("power-10")
    send(engine, MANUAL, valve(20), startUp(true))
    return { engine, now: until(engine, (s) => s.feedPumpsTripped !== null) }
  }

  it("stops all three pumps, shuts the valve and warns with its cause", () => {
    const { now } = tripped()
    expect(now.steamGeneratorLevel).toBeGreaterThan(69)
    expect(now.feedPumps).toEqual([false, false])
    expect(now.startUpFeedPump).toBe(false)
    expect(now.startUpFeedSwitch).toBe("standby")
    expect(now.feedwaterValveOpening).toBe(0)
    expect(alarm(now)?.cause).toBe("steam generator level high")
    expect(now.log.map(({ text }) => text)).toContain("Alarm: Feed pumps tripped: steam generator level high")
  })

  it("refuses a start and the valve knob while the level is not back under 60 %", () => {
    const { engine } = tripped()
    const reason = "steam generator level high"
    expect(send(engine, feedPump(1, true))).toEqual([refused(`Feed pump 2 start refused: ${reason}`)])
    expect(engine.snapshot().status).toContain(`Feed pump 2 start refused: ${reason}`)
    expect(send(engine, startUp(true), valve(10), feedPump(0, false))).toEqual([
      refused(`Start-up feed pump start refused: ${reason}`),
      refused(`Feedwater valve refused: ${reason}`),
      { ok: true },
    ])
    until(engine, (s) => s.steamGeneratorLevel < 60)
    const later = run(engine, 1)
    expect(later.feedPumps).toEqual([false, false])
    expect(later.startUpFeedPump).toBe(false)
    expect(alarm(later)).toBeDefined()
    expect(send(engine, feedPump(0, true))).toEqual([{ ok: true }])
    const restarted = run(engine, 1)
    expect(restarted.feedPumpsTripped).toBeNull()
    // The valve by hand stayed shut, so nothing sprang back
    expect(restarted.feedPumpFlow).toBe(0)
  })
})

describe("the trip on low deaerator level", () => {
  const tripped = () => {
    const engine = createEngine("power-10")
    send(engine, MANUAL, { type: "switchCondensatePump", pump: 0, on: false }, startUp(true))
    return { engine, now: until(engine, (s) => s.feedPumpsTripped !== null) }
  }

  it("stops the feed pumps, takes the valve's opening and leaves the start-up feed pump", () => {
    const { now } = tripped()
    expect(now.deaeratorLevel).toBeLessThan(10)
    expect(now.feedPumps).toEqual([false, false])
    expect(now.startUpFeedPump).toBe(true)
    expect(now.feedwaterValveOpening).toBe(0)
    expect(alarm(now)?.cause).toBe("deaerator level low")
  })

  it("refuses a feed pump start below 12 %", () => {
    const { engine } = tripped()
    expect(send(engine, feedPump(0, true), startUp(false), startUp(true))).toEqual([
      refused("Feed pump 1 start refused: deaerator level low"),
      { ok: true },
      { ok: true },
    ])
    send(engine, { type: "switchCondensatePump", pump: 0, on: true })
    until(engine, (s) => s.deaeratorLevel >= 12.1)
    expect(send(engine, feedPump(0, true))).toEqual([{ ok: true }])
  })
})

/// <reference types="vite/client" />
/**
 * Each chapter of the operating procedure, followed as docs/plant/procedure.md writes it from its preset, with only the
 * actions it names and the board offers. A step is done once its reading shows it worked (ADR 0019).
 */
import { describe, expect, it } from "vitest"
import { createEngine, ROD_GROUPS, STEP_SECONDS } from "../../src/engine/index.ts"
import type { Command, PowerHistory, PresetId, RodSelection, Snapshot } from "../../src/engine/index.ts"
import { XENON_TABLE } from "../../src/board/procedure.ts"

type Send = (command: Command) => void

// One step as written: what the operator does each second until its reading shows. Rods are kept in hand on top of it
type Step = { act?: (s: Snapshot, send: Send) => void; shows: (s: Snapshot) => boolean }

const HOUR = 3600

// Follows the steps in turn, a look each second of plant time, then keeps the last one until the end state has stood
function follow(
  preset: PresetId,
  steps: readonly Step[],
  done: (s: Snapshot) => boolean,
  most: number,
  history?: PowerHistory,
) {
  const engine = createEngine(preset)
  if (history) engine.send({ type: "loadPreset", preset, history })
  const send: Send = (command) => {
    const result = engine.send(command)
    expect(result, JSON.stringify(command)).toEqual({ ok: true })
  }
  // Plant time in seconds at which each step showed
  const shown: number[] = []
  let stood = 0
  for (let second = 0; second < most; second++) {
    const s = engine.snapshot()
    expect(s.scram, `scram at ${second} s`).toBeNull()
    const step = steps[shown.length]
    step?.act?.(s, send)
    if (step?.shows(s)) shown.push(second)
    else if (!step) {
      steps.at(-1)?.act?.(s, send)
      stood = done(s) ? stood + 1 : 0
      // Ten minutes on end
      if (stood >= 600) break
    }
    for (let tenth = 0; tenth < 1 / STEP_SECONDS; tenth++) engine.step()
  }
  const final = engine.snapshot()
  expect(shown.length, `steps done, then ${JSON.stringify(final.status)}`).toBe(steps.length)
  expect(stood, "end state").toBeGreaterThanOrEqual(600)
  const troubles = final.log.filter((entry) => entry.kind !== "action").map((entry) => entry.text)
  return { final, shown, troubles }
}

type Lever = "in" | "out" | null

function lever(s: Snapshot, send: Send, wanted: Lever) {
  if (wanted === null) {
    if (s.lever !== null) send({ type: "releaseRods" })
  } else if (s.lever !== wanted) send({ type: "moveRods", direction: wanted })
}

// The board offers the sequence and the groups
function select(s: Snapshot, send: Send, selection: RodSelection) {
  expect(["sequence", ...ROD_GROUPS.map(({ name }) => name)]).toContain(selection)
  if (s.rodSelection !== selection) send({ type: "selectRods", selection })
}

const short = ({ period }: Snapshot) => period !== null && period > 0 && period < 100

// "Hold OUT until the reactivity reads +40 pcm", and let go while the period is short near critical
const pullTo = (s: Snapshot, pcm: number): Lever =>
  s.reactivity < pcm && !(s.reactivity > -300 && short(s)) ? "out" : null

// Out to +40 pcm, and again each time it has fallen below +30
function climb(s: Snapshot, send: Send) {
  select(s, send, "sequence")
  lever(s, send, pullTo(s, s.lever === "out" || s.reactivity < 30 ? 40 : 30))
}

// "Hold IN until the reactivity reads 0 pcm"
const level = (s: Snapshot, send: Send) => lever(s, send, Math.round(s.reactivity) > 0 ? "in" : null)

// Below the band out to +10 pcm, above it in to −10 pcm
const trim = (low: number, high: number) => (s: Snapshot, send: Send) => {
  if (s.power < low) lever(s, send, pullTo(s, 10))
  else lever(s, send, s.power > high && s.reactivity > -10 ? "in" : null)
}

const levelled = (s: Snapshot) => Math.abs(s.reactivity) <= 10 && s.lever === null

const all = (rods: readonly number[], percent: number) => rods.every((value) => value === percent)

const unblocked = (
  s: Snapshot,
  ids: readonly ("source-range" | "intermediate-range" | "power-range-low")[],
) => ids.filter((id) => s.blockableScrams.includes(id) && !s.blockedScrams.includes(id))

// The table of chapter 2 for a power it prints, read between its rows as the chapter says
function xenonFigure({ power, hours }: PowerHistory) {
  const column = XENON_TABLE.head.indexOf(`${power} %`)
  const rows = XENON_TABLE.rows.map((row) => [Number(row[0]), Number(row[column])] as const)
  const next = rows.findIndex(([at]) => at >= hours)
  const [to, high] = rows[next] as readonly [number, number]
  const [from, low] = rows[next - 1] ?? [to - 1, high]
  return low + ((high - low) * (hours - from)) / (to - from)
}

// Chapter 2 as written
function approach(history?: PowerHistory) {
  const shutdown = (["SA1", "SA2", "SB1", "SB2", "SC", "SD", "SE"] as const).map((name): Step => {
    const group = ROD_GROUPS.find((found) => found.name === name)
    const out = (s: Snapshot) => !!group && s.rods[group.bank][group.group] === 100
    return {
      act: (s, send) => {
        select(s, send, name)
        lever(s, send, out(s) ? null : "out")
      },
      shows: out,
    }
  })
  // The power dips as the rods go in, so the operator does not look back at it
  let reached = false
  // "825 ppm less the figure for the hours as they are by then"; with "—" there is nothing to dilute
  let seconds = 0
  const target = () =>
    history ? 825 - xenonFigure({ ...history, hours: history.hours + seconds / HOUR }) : 825
  const steps: readonly Step[] = [
    // Looking up sends nothing to the plant
    { shows: () => true },
    ...shutdown,
    {
      act: (s, send) => {
        seconds++
        if (s.boron > target() && !s.injection)
          send({ type: "startInjection", kind: "dilute", litres: 25_000 })
        if (s.boron <= target() && s.injection) send({ type: "stopInjection" })
      },
      shows: (s) => s.boron < target() + 0.5 && !s.injection,
    },
    // The plot is optional and sends nothing to the plant
    { shows: () => true },
    {
      act: (s, send) => {
        select(s, send, "sequence")
        lever(s, send, pullTo(s, 40))
      },
      shows: (s) => s.reactivity >= 40,
    },
    {
      act: (s, send) => {
        lever(s, send, null)
        for (const scram of unblocked(s, ["source-range"])) send({ type: "blockScram", scram, on: true })
      },
      shows: (s) => s.blockedScrams.includes("source-range"),
    },
    {
      act: (s, send) => {
        // The intermediate range reads 1.0e-8 A from here
        reached ||= s.power >= 0.000995
        if (reached) level(s, send)
      },
      shows: (s) => reached && levelled(s),
    },
  ]
  // Against xenon the rods go in now and then as it decays, so only the reactivity has to stand
  const still = (s: Snapshot) => Math.abs(s.reactivity) <= 10
  return follow("hot-standby", steps, history ? still : levelled, (history ? 24 : 4) * HOUR, history)
}

describe("golden: the procedure, chapter by chapter as written", () => {
  it("1. heats up from cold shutdown to hot standby", { timeout: 600_000 }, () => {
    const steps: readonly Step[] = [
      {
        act: (s, send) => {
          if (!s.pressureControl) send({ type: "switchPressureControl", on: true })
        },
        shows: (s) => s.pressure >= 25,
      },
      {
        act: (s, send) => {
          if (s.residualHeatRemoval) send({ type: "switchResidualHeatRemoval", on: false })
        },
        shows: (s) => !s.residualHeatRemoval,
      },
      {
        act: (s, send) => {
          const stopped = s.pumps.indexOf(false)
          if (stopped >= 0) send({ type: "switchPump", pump: stopped, on: true })
        },
        shows: (s) => Math.round(s.flow) === 100 && s.coolantAverage > 50.5,
      },
      {
        act: (s, send) => {
          for (const [pump, on] of s.coolingWaterPumps.entries())
            if (!on) send({ type: "switchCoolingWaterPump", pump, on: true })
          if (!s.condensatePumps[0]) send({ type: "switchCondensatePump", pump: 0, on: true })
          if (!s.deaeratorHeating) send({ type: "switchDeaeratorHeating", on: true })
        },
        shows: (s) => s.deaeratorTemperature >= 104.5,
      },
      {
        act: (s, send) => {
          if (s.startUpFeedSwitch !== "on") send({ type: "switchStartUpFeedPump", position: "on" })
        },
        shows: (s) => s.startUpFeedPump && Math.abs(s.steamGeneratorLevel - 33) < 1,
      },
      {
        act: (s, send) => {
          if (!s.lubeOilPump) send({ type: "switchLubeOilPump", on: true })
          if (!s.jackingOilPump) send({ type: "switchJackingOilPump", on: true })
        },
        shows: (s) => s.lubeOilPressure >= 1.1 && s.jackingOilPressure >= 90,
      },
      {
        act: (s, send) => {
          if (!s.turningGear) send({ type: "switchTurningGear", on: true })
        },
        shows: (s) => s.rotorSpeed >= 5,
      },
      {
        act: (s, send) => {
          if (!s.glandSteam && s.steamPressure >= 8) send({ type: "switchGlandSteam", open: true })
        },
        shows: (s) => s.glandSteamPressure === 100,
      },
      {
        act: (s, send) => {
          for (const [pump, position] of s.vacuumSwitches.entries())
            if (position !== "on") send({ type: "switchVacuumPump", pump, position: "on" })
        },
        shows: (s) => s.condenserPressure < 150,
      },
      { shows: (s) => s.pressure > 154.5 && s.bypassOpening > 0 },
    ]
    const { final, shown, troubles } = follow(
      "cold-shutdown",
      steps,
      (s) => s.pressure > 154.5 && Math.abs(s.steamPressure - 76.3) < 0.5,
      20 * HOUR,
    )
    // The deaerator in about 16 minutes, the glands after about 7 hours, the vacuum in about an hour from there, and
    // about 15 hours from the pumps to the end
    const [, , pumps = 0, deaerator = 0, , , , glands = 0, vacuum = 0, standby = 0] = shown
    expect((deaerator - pumps) / 60).toBeLessThan(20)
    expect((glands - pumps) / HOUR).toBeGreaterThan(6.5)
    expect((glands - pumps) / HOUR).toBeLessThan(7.5)
    expect((vacuum - glands) / HOUR).toBeLessThan(1.3)
    expect((standby - pumps) / HOUR).toBeGreaterThan(14)
    expect((standby - pumps) / HOUR).toBeLessThan(15.5)
    expect(troubles).toEqual([])
    expect(Math.round(final.coolantAverage)).toBe(292)
    expect(Math.round(final.pressure)).toBe(155)
    expect(Math.round(final.steamPressure)).toBe(76)
    expect(Math.round(final.steamGeneratorLevel)).toBe(33)
    expect([final.startUpFeedSwitch, final.startUpFeedMode]).toEqual(["on", "automatic"])
    expect([final.turningGear, final.rotorSpeed, final.glandSteam]).toEqual([true, 5, true])
    expect(final.condenserPressure).toBeLessThan(150)
    expect(Object.values(final.rods).every((groups) => all(groups, 0))).toBe(true)
  })

  it("2. approaches critical from hot standby", { timeout: 120_000 }, () => {
    const { final, troubles } = approach()
    expect(troubles).toEqual([])
    expect(final.boron).toBeCloseTo(825, 0)
    expect(final.power).toBeCloseTo(0.001, 3)
    expect(final.blockedScrams).toEqual(["source-range"])
    expect(all(final.rods.A, 100) && all(final.rods.D, 0)).toBe(true)
    expect(Math.abs((final.rods.B[0] as number) - 87)).toBeLessThan(2)
    expect(Math.abs((final.rods.C[0] as number) - 31)).toBeLessThan(2)
  })

  it("2. approaches critical against a high xenon peak", { timeout: 300_000 }, () => {
    const { final, troubles } = approach({ power: 100, hours: 8 })
    // The warning the chapter says to expect, and nothing else
    expect(troubles).toEqual(["Alarm: Cold shutdown margin low"])
    // Diluted less than the 395 ppm of the peak, as the xenon has decayed meanwhile
    expect(Math.abs(final.boron - 450)).toBeLessThan(10)
    // So the rods stand near their place without xenon
    expect(final.rods.B[0]).toBeGreaterThan(50)
    expect(final.power).toBeCloseTo(0.001, 3)
    expect(final.blockedScrams).toEqual(["source-range"])
    expect(Math.abs(final.reactivity)).toBeLessThanOrEqual(10)
  })

  it("3. raises from critical to 1 %", { timeout: 120_000 }, () => {
    // The chapter reads the intermediate range: 0.9 % is 9.0e-6 A and 1.1 % is 1.1e-5 A
    const periods: number[] = []
    const steps: readonly Step[] = [
      {
        act: (s, send) => {
          select(s, send, "sequence")
          lever(s, send, pullTo(s, 40))
        },
        shows: (s) => s.reactivity >= 40,
      },
      {
        act: (s, send) => {
          lever(s, send, null)
          if (s.power > 0.01 && s.power < 0.1 && s.period !== null) periods.push(s.period)
          if (s.power >= 0.9) level(s, send)
        },
        shows: (s) => s.power >= 0.9 && levelled(s),
      },
      { act: trim(0.9, 1.1), shows: (s) => s.power >= 0.9 && s.power <= 1.1 },
      { act: trim(0.9, 1.1), shows: (s) => Math.abs(s.steamFlow - 17) < 1 },
    ]
    const done = (s: Snapshot) => Math.abs(s.power - 1) <= 0.1 && Math.abs(s.steamFlow - 17) < 1
    const { final, troubles } = follow("critical", steps, done, 6 * HOUR)
    expect(troubles).toEqual([])
    // "Period about 200 s"
    expect(Math.min(...periods)).toBeGreaterThan(130)
    expect(Math.max(...periods)).toBeLessThan(260)
    expect(Math.round(final.coolantAverage)).toBe(292)
    expect(final.startUpFeedPump && !final.feedPumps.includes(true)).toBe(true)
    expect(Math.abs(final.steamGeneratorLevel - final.programmedLevel)).toBeLessThan(0.5)
  })

  it("4. raises from 1 % to 10 % and hands over to a feed pump", { timeout: 120_000 }, () => {
    const hold = trim(9.5, 10.5)
    const steps: readonly Step[] = [
      { act: climb, shows: (s) => s.power > 1.2 },
      {
        act: (s, send) => {
          climb(s, send)
          if (s.power >= 2 && !s.feedPumps[0]) send({ type: "switchFeedPump", pump: 0, on: true })
        },
        shows: (s) => s.feedPumps[0] === true && s.feedwaterValveOpening > 0,
      },
      {
        act: (s, send) => {
          if (s.power < 9.5) climb(s, send)
          else level(s, send)
        },
        shows: (s) => s.power >= 9.5 && levelled(s),
      },
      {
        act: (s, send) => {
          hold(s, send)
          if (s.startUpFeedSetting < 0.05 && s.startUpFeedSwitch !== "standby")
            send({ type: "switchStartUpFeedPump", position: "standby" })
        },
        shows: (s) => s.startUpFeedSwitch === "standby" && !s.startUpFeedPump,
      },
    ]
    const done = (s: Snapshot) =>
      Math.abs(s.power - 10) <= 0.5 && Math.abs(s.steamGeneratorLevel - s.programmedLevel) < 1
    const { final, troubles } = follow("power-1", steps, done, 4 * HOUR)
    expect(troubles).toEqual([])
    expect(Math.round(final.coolantAverage)).toBe(294)
    expect(final.feedPumps).toEqual([true, false])
    expect([final.startUpFeedSwitch, final.startUpFeedPump]).toEqual(["standby", false])
    expect(Math.abs(final.steamFlow - 150)).toBeLessThan(15)
    expect(Math.abs(final.feedwaterFlow - final.steamFlow)).toBeLessThan(5)
  })

  it("5. raises from 10 % to about 30 % on the bypass", { timeout: 120_000 }, () => {
    const startup = ["intermediate-range", "power-range-low"] as const
    const hold = trim(29, 30)
    const steps: readonly Step[] = [
      { act: climb, shows: (s) => s.power > 10 && unblocked(s, startup).length === 2 },
      {
        act: (s, send) => {
          climb(s, send)
          for (const scram of unblocked(s, startup)) send({ type: "blockScram", scram, on: true })
        },
        shows: (s) => startup.every((id) => s.blockedScrams.includes(id)),
      },
      { act: climb, shows: (s) => s.power >= 29 },
      { act: level, shows: levelled },
      { act: hold, shows: (s) => s.power >= 29 && s.power <= 30 },
    ]
    const done = (s: Snapshot) =>
      s.power >= 29 && s.power <= 30 && Math.abs(s.steamGeneratorLevel - s.programmedLevel) < 1
    const { final, troubles } = follow("power-10", steps, done, 4 * HOUR)
    expect(troubles).toEqual([])
    expect(Math.abs(final.coolantAverage - 298)).toBeLessThan(1)
    expect(Math.round(final.steamPressure)).toBe(76)
    expect(Math.abs(final.steamFlow - 490)).toBeLessThan(20)
    expect(Math.abs(final.bypassOpening - 65)).toBeLessThan(3)
    expect(Math.abs(final.bypassRoom - 15)).toBeLessThan(2)
    expect(final.feedPumps).toEqual([true, false])
  })
})

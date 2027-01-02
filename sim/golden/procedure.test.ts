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
  // Where a chapter asks for SCRAM, it is not a fault
  scrams = false,
) {
  const engine = createEngine(preset)
  if (history) engine.send({ type: "loadPreset", preset, history })
  const send: Send = (command) => {
    const result = engine.send(command)
    expect(result, JSON.stringify(command)).toEqual({ ok: true })
  }
  // The scram a preset starts with, allowed until it is reset
  const started = engine.snapshot().scram
  let standing = started !== null
  // Plant time in seconds at which each step showed
  const shown: number[] = []
  let stood = 0
  for (let second = 0; second < most; second++) {
    const s = engine.snapshot()
    standing &&= s.scram === started
    if (!scrams && !standing) expect(s.scram, `scram at ${second} s`).toBeNull()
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

// The steps of chapter 8 as written
function coolDownSteps() {
  // Seconds since the override was pressed: a new setpoint every ten minutes
  let seconds = 0
  const turbineStopped = (s: Snapshot) =>
    !s.turningGear && s.lubeOilSwitch === "off" && !s.jackingOilPump && !s.glandSteam
  const steps: readonly Step[] = [
    {
      act: (s, send) => {
        if (!s.bypassOverride) send({ type: "switchBypassOverride", on: true })
        if (seconds++ % 600 === 0 && s.bypassSetpoint > 9)
          send({ type: "setBypassSetpoint", bar: Math.max(9, Math.round(s.bypassSetpoint * 0.9)) })
      },
      shows: (s) => s.coolantAverage < 177 && s.pressure < 30,
    },
    {
      act: (s, send) => {
        if (!s.residualHeatRemoval) send({ type: "switchResidualHeatRemoval", on: true })
      },
      shows: (s) => s.residualHeatRemoval,
    },
    {
      act: (s, send) => {
        if (s.bypassOverride) send({ type: "switchBypassOverride", on: false })
      },
      shows: (s) => !s.bypassOverride && s.bypassOpening === 0,
    },
    {
      act: (s, send) => {
        for (const [pump, position] of s.vacuumSwitches.entries())
          if (position !== "off") send({ type: "switchVacuumPump", pump, position: "off" })
      },
      shows: (s) => s.vacuumSwitches.every((position) => position === "off"),
    },
    {
      act: (s, send) => {
        if (s.glandSteam) send({ type: "switchGlandSteam", open: false })
      },
      shows: (s) => s.glandSteamPressure === 0,
    },
    {
      act: (s, send) => {
        if (s.isolationValves) send({ type: "switchIsolationValves", open: false })
      },
      shows: (s) => s.isolationValveOpening === 0,
    },
    {
      act: (s, send) => {
        if (s.turningGear) send({ type: "switchTurningGear", on: false })
      },
      shows: (s) => s.rotorSpeed === 0,
    },
    {
      act: (s, send) => {
        if (s.jackingOilPump) send({ type: "switchJackingOilPump", on: false })
        if (s.lubeOilSwitch !== "off") send({ type: "switchLubeOilPump", position: "off" })
      },
      shows: (s) => s.jackingOilPressure === 0 && s.lubeOilPressure === 0,
    },
    {
      act: (s, send) => {
        const running = s.pumps.lastIndexOf(true)
        if (s.pumps.filter(Boolean).length > 1) send({ type: "switchPump", pump: running, on: false })
      },
      shows: (s) => s.pumps.filter(Boolean).length === 1,
    },
    {
      act: (s, send) => {
        const running = s.pumps.indexOf(true)
        if (running >= 0 && s.coolantAverage <= 60) send({ type: "switchPump", pump: running, on: false })
      },
      shows: (s) => !s.pumps.includes(true) && Math.round(s.coolantAverage) === 50,
    },
  ]
  const done = (s: Snapshot) => Math.round(s.coolantAverage) === 50 && turbineStopped(s)
  return { steps, done }
}

// Chapter 8 as written, from its preset
function coolDown(history?: PowerHistory) {
  const { steps, done } = coolDownSteps()
  const run = follow("hot-standby", steps, done, 24 * HOUR, history)
  const [onBypass = 0, rhr = 0, , , glands = 0, , , , , cold = 0] = run.shown
  // Plant hours of step 1 and of steps 2 to 10, and minutes from RHR to the shut glands
  return { ...run, cooling: onBypass / HOUR, onRhr: (cold - rhr) / HOUR, unsealed: (glands - rhr) / 60 }
}

// Chapter 5 as written, without its optional steps, and then these two
function runUpSteps() {
  const reset = (s: Snapshot, send: Send) => {
    if (s.turbineTripped) send({ type: "resetTurbine" })
  }
  const runTo = (speed: 500 | 1500 | 3000) => (s: Snapshot, send: Send) => {
    if (s.turbineSpeedSetting !== speed) send({ type: "setTurbineSpeed", speed })
  }
  const about = (value: number, figure: number, within: number) => Math.abs(value - figure) <= within
  const oiled = (s: Snapshot, jacking: number) =>
    s.lubeOilPressure === 1.1 && s.jackingOilPressure === jacking && about(s.condenserPressure, 23, 2)
  const atSpeed = (s: Snapshot, speed: number) => about(s.rotorSpeed, speed, 0.5)
  const bypass = (s: Snapshot, percent: number) =>
    about(s.bypassOpening, percent, 1) && about(s.steamPressure, 76.3, 0.5)
  const settled = (s: Snapshot) =>
    atSpeed(s, 3000) && about(s.turbineValveOpening, 1, 0.05) && about(s.turbineSteamFlow, 20, 1)
  const required: readonly Step[] = [
    {
      act: (s, send) => {
        if (!s.lubeOilPump) send({ type: "switchLubeOilPump", position: "on" })
        if (!s.jackingOilPump) send({ type: "switchJackingOilPump", on: true })
        if (!s.turningGear) send({ type: "switchTurningGear", on: true })
        if (!s.glandSteam) send({ type: "switchGlandSteam", open: true })
      },
      shows: (s) => oiled(s, 90) && s.rotorSpeed === 5 && s.glandSteamPressure === 100,
    },
    { shows: (s) => bypass(s, 20) },
    { act: reset, shows: (s) => !s.turbineTripped && s.turbineTripCause === null },
    { act: runTo(500), shows: (s) => atSpeed(s, 500) && !s.turningGearEngaged },
    { shows: (s) => oiled(s, 90) && !s.turbineTripped },
    { act: runTo(1500), shows: (s) => atSpeed(s, 1500) },
    { shows: (s) => oiled(s, 0) && s.jackingOilPump && about(s.turbineSteamFlow, 3, 0.5) },
    { act: runTo(3000), shows: (s) => atSpeed(s, 3000) },
    { shows: settled },
    { shows: (s) => bypass(s, 18) },
    {
      act: (s, send) => {
        if (s.lubeOilSwitch !== "standby") send({ type: "switchLubeOilPump", position: "standby" })
      },
      shows: (s) => !s.lubeOilPump && s.lubeOilPressure === 1.1,
    },
  ]
  const optional: readonly Step[] = [
    {
      act: (s, send) => {
        if (!s.turbineTripped && s.turbineSpeedSetting !== "overspeed")
          send({ type: "setTurbineSpeed", speed: "overspeed" })
      },
      shows: (s) =>
        s.turbineTripped &&
        s.turbineTripCause === "overspeed" &&
        s.alarms.some(({ id }) => id === "turbine-trip"),
    },
    {
      act: (s, send) => {
        reset(s, send)
        if (!s.turbineTripped) runTo(3000)(s, send)
      },
      shows: (s) => !s.turbineTripped && atSpeed(s, 3000),
    },
  ]
  return { required, optional, settled, bypass, about }
}

// Plant seconds from one short pull on the lever to the next, and K off the reference at which the operator pulls
const PULL_EVERY = 5
const OFF = 1

// "More than 1 K below, hold OUT for a moment, more than 1 K above, hold IN"
function onReference() {
  let second = 0
  return (s: Snapshot, send: Send, directions: readonly Lever[] = ["in", "out"]) => {
    select(s, send, "sequence")
    const off = s.coolantAverage - s.referenceTemperature
    const wanted: Lever = off < 0 ? "out" : "in"
    const pull = Math.abs(off) > OFF && second++ % PULL_EVERY === 0 && directions.includes(wanted)
    lever(s, send, pull ? wanted : null)
    // The warning stands beyond 2.8 K, and the operator stays within it
    if (s.breakerClosed && s.bypassOpening === 0) expect(Math.abs(off)).toBeLessThan(2.8)
  }
}

// Chapter 6 as written, from the end of chapter 5
function loadSteps() {
  const startup = ["intermediate-range", "power-range-low"] as const
  const follows = onReference()
  const about = (value: number, figure: number, within: number) => Math.abs(value - figure) <= within
  let levelling = false
  let borating = false
  const steps: readonly Step[] = [
    { act: climb, shows: (s) => s.power > 10 && unblocked(s, startup).length === 2 },
    {
      act: (s, send) => {
        climb(s, send)
        for (const scram of unblocked(s, startup)) send({ type: "blockScram", scram, on: true })
      },
      shows: (s) => startup.every((id) => s.blockedScrams.includes(id)),
    },
    {
      act: (s, send) => {
        levelling ||= s.power >= 15.5
        if (levelling) level(s, send)
        else climb(s, send)
      },
      shows: (s) => levelling && levelled(s) && about(s.power, 15, 1),
    },
    {
      act: (s, send) => {
        lever(s, send, null)
        if (s.bypassMode !== "automatic") send({ type: "setBypassMode", mode: "automatic" })
      },
      shows: (s) => about(s.steamPressure, 76.3, 0.5) && about(s.bypassOpening, 26, 2),
    },
    {
      act: (s, send) => {
        if (s.turbineSpeedTrim < 2) send({ type: "trimSpeed", by: 1 })
      },
      shows: (s) => about(s.rotorSpeed, 3002, 0.1) && about(s.slip, 2, 0.1),
    },
    {
      act: (s, send) => {
        if (!s.breakerClosed && !s.closeWaiting) send({ type: "closeBreaker" })
      },
      shows: (s) => s.breakerClosed && about(s.turbineLoad, 5, 0.5) && about(s.electricalOutput, 57, 2),
    },
    {
      act: (s, send) => {
        if (s.loadRate !== 1) send({ type: "setLoadRate", rate: 1 })
        if (s.loadSetpoint !== 60) send({ type: "setLoadSetpoint", percent: 60 })
      },
      shows: (s) => s.turbineLoad > 5.5,
    },
    { shows: (s) => s.bypassOpening === 0 && about(s.turbineLoad, 14, 2) && about(s.power, 15, 2) },
    {
      act: follows,
      shows: (s) => s.turbineLoad >= 40 && about(s.coolantAverage, 298, 2),
    },
    {
      act: (s, send) => {
        follows(s, send)
        if (!s.condensatePumps[1]) send({ type: "switchCondensatePump", pump: 1, on: true })
      },
      shows: (s) => s.condensatePumps.filter(Boolean).length === 2 && about(s.deaeratorLevel, 50, 1),
    },
    {
      act: follows,
      shows: (s) =>
        s.turbineLoad > 59.95 &&
        about(s.electricalOutput, 715, 5) &&
        about(s.power, 59, 2) &&
        about(s.coolantAverage, 301, 1),
    },
    {
      act: (s, send) => {
        follows(s, send)
        // The boron switch at 3500 L of boric acid, stopped by hand
        if (!borating) send({ type: "startInjection", kind: "borate", litres: 3500 })
        borating = true
        if (s.injection && s.injection.injected >= 1000) send({ type: "stopInjection" })
      },
      shows: (s) =>
        borating &&
        !s.injection &&
        about(s.boron, 776, 2) &&
        about(s.rods.C[0] as number, 95, 2) &&
        about(s.rods.D[0] as number, 38, 3),
    },
    {
      act: (s, send) => {
        follows(s, send)
        if (s.loadSetpoint !== 5) send({ type: "setLoadSetpoint", percent: 5 })
      },
      shows: (s) => s.turbineLoad < 59,
    },
    {
      act: (s, send) => {
        if (s.power > 12) follows(s, send, ["in"])
        else lever(s, send, null)
      },
      shows: (s) => s.turbineLoad < 5.01 && about(s.power, 10, 1) && s.bypassOpening > 0,
    },
    {
      act: (s, send) => {
        lever(s, send, null)
        if (s.breakerClosed) send({ type: "openBreaker" })
      },
      shows: (s) => !s.breakerClosed && s.electricalOutput === 0 && about(s.rotorSpeed, 3000, 1),
    },
  ]
  const done = (s: Snapshot) =>
    !s.breakerClosed && about(s.power, 10, 1) && about(s.rotorSpeed, 3000, 1) && s.bypassOpening > 0
  return { steps, done }
}

// Chapter 7 as written, from the end of the load part of chapter 6
function fullLoadSteps() {
  const follows = onReference()
  const about = (value: number, figure: number, within: number) => Math.abs(value - figure) <= within
  const two = (pumps: readonly boolean[]) => pumps.filter(Boolean).length === 2
  // The boron before the dilution that makes room, and before the one against the xenon
  let room: number | null = null
  let started = false
  let stopped = false
  let before: number | null = null
  let diluted = false
  const steps: readonly Step[] = [
    {
      act: (s, send) => {
        follows(s, send)
        expect(s.turbineLoad).toBeLessThan(65)
        if (!s.feedPumps[1]) send({ type: "switchFeedPump", pump: 1, on: true })
      },
      shows: (s) => two(s.feedPumps) && two(s.condensatePumps) && about(s.feedwaterFlow, 1050, 30),
    },
    {
      act: (s, send) => {
        follows(s, send)
        if (s.bypassSignal !== "temperature") send({ type: "setBypassSignal", signal: "temperature" })
      },
      shows: (s) => s.bypassSignal === "temperature" && s.bypassMode === "automatic" && s.bypassOpening === 0,
    },
    {
      act: (s, send) => {
        follows(s, send)
        if (!s.reheaterSteam) send({ type: "switchReheaterSteam", on: true })
      },
      shows: (s) => s.reheaterSteam && s.exhaustMoisture !== null && s.exhaustMoisture < 12,
    },
    {
      act: (s, send) => {
        follows(s, send)
        room ??= s.boron
        if (!started) send({ type: "startInjection", kind: "dilute", litres: 5000 })
        started = true
        if (s.injection && s.injection.injected >= 1500) {
          send({ type: "stopInjection" })
          stopped = true
        }
      },
      shows: (s) => stopped && !s.injection && about((room ?? 0) - s.boron, 6, 1.5),
    },
    {
      act: (s, send) => {
        follows(s, send)
        if (s.loadRate !== 3) send({ type: "setLoadRate", rate: 3 })
        if (s.loadSetpoint !== 100) send({ type: "setLoadSetpoint", percent: 100 })
      },
      shows: (s) => s.turbineLoad > 61,
    },
    {
      act: follows,
      shows: (s) =>
        s.turbineLoad >= 99 &&
        about(s.electricalOutput, 1210, 10) &&
        about(s.power, 101, 1) &&
        about(s.coolantAverage, 308, 1),
    },
    {
      act: follows,
      shows: (s) =>
        about(s.deltaT, 34, 0.5) &&
        about(s.pressure, 155, 3) &&
        s.rods.C[0] === 100 &&
        about(s.rods.D[0] as number, 77, 3) &&
        !s.alarms.some(({ id }) => id === "delta-t-high"),
    },
    {
      act: (s, send) => {
        follows(s, send)
        if (before === null && (s.rods.D[0] as number) >= 90) {
          before = s.boron
          send({ type: "startInjection", kind: "dilute", litres: 5000 })
        }
        if (s.injection && s.injection.injected >= 2500) {
          send({ type: "stopInjection" })
          diluted = true
        }
      },
      shows: (s) =>
        diluted &&
        !s.injection &&
        about((before ?? 0) - s.boron, 10, 2) &&
        about(s.rods.D[0] as number, 80, 3),
    },
  ]
  const done = (s: Snapshot) =>
    s.turbineLoad >= 99 && s.breakerClosed && about(s.coolantAverage, 309, 1.5) && s.reheaterSteam
  return { steps, done }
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
          if (s.startUpFeedSwitch !== "on") send({ type: "switchStartUpFeedPump", position: "on" })
        },
        shows: (s) => s.startUpFeedPump && s.steamGeneratorLevel >= 32.5,
      },
      {
        act: (s, send) => {
          if (s.scram !== null) send({ type: "resetScram" })
        },
        shows: (s) => s.scram === null,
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
          if (!s.lubeOilPump) send({ type: "switchLubeOilPump", position: "on" })
          // The jacking oil pump needs lube oil pressure first
          if (!s.jackingOilPump && s.lubeOilPressure >= 0.3) send({ type: "switchJackingOilPump", on: true })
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
          if (!s.isolationValves) send({ type: "switchIsolationValves", open: true })
        },
        shows: (s) => s.isolationValveOpening === 100,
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
    // The steam generators filled in about 16 minutes, the deaerator in about 16 minutes, the glands after
    // about 7 hours, the vacuum in about an hour from there, and about 15 hours from the pumps to the end
    const [, filled = 0, , , pumps = 0, deaerator = 0, , , , glands = 0, vacuum = 0, standby = 0] = shown
    expect(Math.abs(filled / 60 - 16)).toBeLessThan(1)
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

  // No chapter writes this run since the turbine takes the load, but it stays (ADR 0022)
  it("raises from 10 % to about 30 % on the bypass", { timeout: 120_000 }, () => {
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
    expect(Math.abs(final.steamFlow - 440)).toBeLessThan(20)
    expect(Math.abs(final.bypassOpening - 58)).toBeLessThan(3)
    expect(Math.abs(final.bypassRoom - 22)).toBeLessThan(2)
    expect(final.feedPumps).toEqual([true, false])
  })

  it("5. runs the turbine up to 3000 rpm, tests its overspeed trip and runs up again", {
    timeout: 120_000,
  }, () => {
    const { required, optional, settled, bypass, about } = runUpSteps()
    const steps = [...required, ...optional]
    const done = (s: Snapshot) => settled(s) && bypass(s, 18) && about(s.power, 10, 0.5)
    const { final, shown, troubles } = follow("power-10", steps, done, 2 * HOUR)
    // "In under 2 minutes", "in under 4 minutes", "in 5 minutes" and "in about a minute"
    const [, , reset0 = 0, to500 = 0, , to1500 = 0, , to3000 = 0, , , standby = 0, tripped = 0] = shown
    expect(to500 - reset0).toBeLessThan(120)
    expect(to1500 - to500).toBeLessThan(240)
    expect(about(to3000 - to1500, 300, 5)).toBe(true)
    expect(about(tripped - standby, 60, 10)).toBe(true)
    expect(troubles).toEqual(["Alarm: Turbine trip: overspeed"])
    expect(Math.round(final.coolantAverage)).toBe(294)
    expect([final.lubeOilSwitch, final.lubeOilPump]).toEqual(["standby", false])
    expect([final.jackingOilPump, final.jackingOilPumpRunning]).toEqual([true, false])
    expect([final.turningGear, final.turningGearEngaged]).toEqual([true, false])
  })

  it("6. synchronises, loads to 60 % and comes down to an open breaker", { timeout: 300_000 }, () => {
    const { required } = runUpSteps()
    const { steps, done } = loadSteps()
    const { final, shown, troubles } = follow("power-10", [...required, ...steps], done, 6 * HOUR)
    expect(troubles).toEqual(["Alarm: Exhaust moisture high"])
    // ARM waits at most a minute for 12 o'clock
    const at = shown.slice(required.length)
    const [, , , , raised = 0, closed = 0] = at
    expect(closed - raised).toBeLessThan(60)
    expect(Math.round(final.coolantAverage)).toBe(294)
    expect(final.feedPumps).toEqual([true, false])
    expect(final.condensatePumps.filter(Boolean)).toHaveLength(2)
    expect(final.startUpFeedSwitch).toBe("standby")
  })

  it("7. loads from 60 % to 100 % turbine load", { timeout: 600_000 }, () => {
    const { required } = runUpSteps()
    const load = loadSteps().steps.slice(0, 12)
    const full = fullLoadSteps()
    const steps = [...required, ...load, ...full.steps]
    const { final, shown, troubles } = follow("power-10", steps, full.done, 12 * HOUR)
    expect(troubles).toEqual(["Alarm: Exhaust moisture high"])
    expect(final.alarms.find(({ id }) => id === "exhaust-moisture-high")?.state).not.toBe("new")
    const at = shown.slice(required.length + load.length)
    const [, , reheating = 0, , loading = 0, loaded = 0] = at
    // "In about 4 minutes", "in about 14 minutes" and about 20 minutes from step 1 to full load
    expect(Math.abs((reheating - (at[1] as number)) / 60 - 4)).toBeLessThan(1.5)
    expect(Math.abs((loaded - loading) / 60 - 14)).toBeLessThan(2)
    expect(Math.abs((loaded - (shown[required.length + load.length - 1] as number)) / 60 - 25)).toBeLessThan(
      4,
    )
    expect(final.feedPumps).toEqual([true, true])
    expect(final.bypassOpening).toBe(0)
    expect(final.bypassSignal).toBe("temperature")
  })

  it("8. cools down from hot standby to cold shutdown", { timeout: 300_000 }, () => {
    const { final, troubles, cooling, onRhr } = coolDown()
    // The one alarm the chapter says to expect
    expect(troubles).toEqual(["Alarm: Pressurizer pressure low"])
    expect(Math.abs(cooling - 3.5)).toBeLessThan(0.5)
    expect(Math.abs(onRhr - 4)).toBeLessThan(1)
    expect(Math.round(final.coolantAverage)).toBe(50)
    expect(Math.abs(final.pressure - 26)).toBeLessThan(1)
    expect(final.residualHeatRemoval).toBe(true)
    expect(final.pumps).toEqual([false, false, false, false])
    expect(final.vacuumSwitches).toEqual(["off", "off", "off"])
    expect(Object.values(final.rods).every((groups) => all(groups, 0))).toBe(true)
  })

  it("8. cools down a plant that comes from the end of chapter 6", { timeout: 600_000 }, () => {
    const { required } = runUpSteps()
    const load = loadSteps()
    const cool = coolDownSteps()
    // What the start of chapter 8 asks of such a plant
    const start: readonly Step[] = [
      {
        act: (s, send) => {
          if (!s.turbineTripped) send({ type: "tripTurbine" })
        },
        shows: (s) => s.turbineTripped,
      },
      {
        act: (s, send) => {
          if (
            s.scram === null &&
            Object.values(s.rods).some((groups) => groups.some((percent) => percent > 0))
          )
            send({ type: "scram" })
          if (s.scram !== null && Object.values(s.rods).every((groups) => all(groups, 0)))
            send({ type: "resetScram" })
        },
        shows: (s) => s.scram === null && Object.values(s.rods).every((groups) => all(groups, 0)),
      },
      {
        act: (s, send) => {
          if (s.startUpFeedSwitch !== "on") send({ type: "switchStartUpFeedPump", position: "on" })
          for (const [pump, running] of s.feedPumps.entries())
            if (running) send({ type: "switchFeedPump", pump, on: false })
          if (s.boron < 825 && !s.injection) send({ type: "startInjection", kind: "borate", litres: 30_000 })
          if (s.boron >= 825 && s.injection) send({ type: "stopInjection" })
        },
        shows: (s) => s.boron >= 824.9 && !s.injection && !s.feedPumps.includes(true),
      },
      { shows: (s) => s.rotorSpeed === 5 && s.turningGearEngaged },
    ]
    const steps = [...required, ...load.steps, ...start, ...cool.steps]
    const { final, troubles } = follow("power-10", steps, cool.done, 30 * HOUR, undefined, true)
    expect([...new Set(troubles)]).toEqual([
      "Alarm: Exhaust moisture high",
      "SCRAM: manual",
      "Alarm: Pressurizer pressure low",
    ])
    expect(Math.round(final.coolantAverage)).toBe(50)
    expect(final.residualHeatRemoval).toBe(true)
  })

  it("8. cools down two hours after a scram from full power", { timeout: 600_000 }, () => {
    const { final, troubles, onRhr } = coolDown({ power: 100, hours: 2 })
    // What the chapter says to expect of decay heat, and no warning of the turbine
    expect([...new Set(troubles)]).toEqual([
      "Alarm: Pressurizer pressure low",
      "Alarm: Bypass near its limit",
    ])
    expect(onRhr).toBeGreaterThan(8)
    expect(onRhr).toBeLessThan(14)
    expect(Math.round(final.coolantAverage)).toBe(50)
  })
})

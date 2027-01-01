/**
 * The scripted operators of the named scenarios. They keep nothing of their own and go by the snapshot alone, as the
 * runner replays a scenario at changing playback speeds.
 */
import {
  BYPASS_SETPOINT_RANGE,
  FEEDWATER_VALVE_FLOW,
  START_UP_FEED_MOST,
  STEP_SECONDS,
  createEngine,
} from "../src/engine/index.ts"
import type { Command, CommandResult, Engine, RodSelection, ScramId, Snapshot } from "../src/engine/index.ts"
import { saturationPressure, saturationTemperature } from "../src/engine/water/index.ts"

export type Send = (command: Command) => CommandResult
export type Operate = (snapshot: Snapshot, send: Send) => void

const STARTUP = ["intermediate-range", "power-range-low"] as const
const SHUTDOWN = ["SA", "SB", "SC", "SD", "SE"] as const

// Percent power at which the operator stops and holds the reactor critical, as in the critical preset
export const HOLD_POWER = 0.001
// Percent power the operator raises to: full power waits for the turbine (ADR 0012)
export const RAISED_POWER = 30

type Lever = "in" | "out" | null

function lever(snapshot: Snapshot, send: Send, wanted: Lever) {
  if (wanted === null) {
    if (snapshot.lever !== null) send({ type: "releaseRods" })
  } else if (snapshot.lever !== wanted) send({ type: "moveRods", direction: wanted })
}

function select(snapshot: Snapshot, send: Send, selection: RodSelection) {
  if (snapshot.rodSelection !== selection) send({ type: "selectRods", selection })
}

const rising = ({ period }: Snapshot) => period !== null && period > 0 && period < 100

// Sets each of these startup blocks as soon as it may be set
function block(snapshot: Snapshot, send: Send, scrams: readonly ScramId[]) {
  for (const scram of scrams)
    if (snapshot.blockableScrams.includes(scram) && !snapshot.blockedScrams.includes(scram))
      send({ type: "blockScram", scram, on: true })
}

// Towards a small positive reactivity to climb, then level off once high enough
function towardsCritical(snapshot: Snapshot): Lever {
  // pcm the operator aims for
  const target = snapshot.power < HOLD_POWER ? 40 : 0
  // Close to critical the operator waits while the period is short, long before the block at 30 s
  const waiting = snapshot.reactivity > -300 && rising(snapshot)
  if (snapshot.reactivity < target - 10 && !waiting) return "out"
  return snapshot.reactivity > target + 10 ? "in" : null
}

// Shutdown banks first, then the sequence, with the source range blocked
export const approach: Operate = (snapshot, send) => {
  block(snapshot, send, ["source-range"])
  const bank = SHUTDOWN.find((name) => snapshot.rods[name].some((percent) => percent < 100))
  select(snapshot, send, bank ?? "sequence")
  lever(snapshot, send, bank === undefined ? towardsCritical(snapshot) : "out")
}

function towards(power: number, snapshot: Snapshot): Lever {
  // pcm the operator aims for: three per percent still to go, at most 40
  const target = Math.min(3 * (power - snapshot.power), 40)
  if (snapshot.reactivity < target - 1 && snapshot.power < power - 0.5 && !rising(snapshot)) return "out"
  return snapshot.reactivity > target + 5 || snapshot.power > power + 0.5 ? "in" : null
}

// Raises to this percent power with the startup scrams blocked and holds it there, trimming as the decay heat builds up
const raiseTo =
  (power: number): Operate =>
  (snapshot, send) => {
    block(snapshot, send, STARTUP)
    select(snapshot, send, "sequence")
    lever(snapshot, send, towards(power, snapshot))
  }

export const raise = raiseTo(RAISED_POWER)

// Percent power of the handover run: that of the 10 % preset
export const HANDED_OVER_POWER = 10
export const raiseToHandOver = raiseTo(HANDED_OVER_POWER)

// Percent power past what the bypass takes, about 44 %, but within what the steam relief valve takes on top of it
export const PAST_BYPASS_POWER = 57
// Seconds from one short pull on the lever to the next: the bypass controller is slow, and at a faster rise the
// steam pressure reaches the relief valve before the bypass is fully open
const PULL_EVERY = 30

// Raises as in the golden path, then goes on past the bypass limit by one second of withdrawal at a time
export const raisePastBypass: Operate = (snapshot, send) => {
  if (snapshot.power < RAISED_POWER - 1) return raise(snapshot, send)
  const pull = snapshot.power < PAST_BYPASS_POWER - 0.5 && Math.round(snapshot.plantTime) % PULL_EVERY === 0
  lever(snapshot, send, pull ? "out" : null)
}

// Raised power until the manual scram; resets once the rods are in and, after the wait, goes back to critical
export const scramAndRestart =
  (scramAt: number, restartAfter: number): Operate =>
  (snapshot, send) => {
    const time = Math.round(snapshot.plantTime)
    if (time < scramAt) raise(snapshot, send)
    else if (time === scramAt) send({ type: "scram" })
    else if (snapshot.scram !== null) {
      if (Object.values(snapshot.rods).every((groups) => groups.every((percent) => percent === 0)))
        send({ type: "resetScram" })
    } else if (time >= scramAt + restartAfter) approach(snapshot, send)
  }

// Seconds from one look at the level to the next: what a person at the knobs can keep up (A)
export const LEVEL_EVERY = 10
// kg/s more feedwater than steam for each percent the level is below its program, so that it comes back in minutes (A)
const FLOW_PER_PERCENT = 10
// kg/s of feedwater wanted above which the operator hands over to the feed pumps, about 2 % power, and below which the
// start-up feed pump takes over again (A)
const TO_FEED_PUMPS = 28
const TO_START_UP = 20

const onTheKnob = (value: number, most: number) => Math.min(Math.max(Math.round(value * 10) / 10, 0), most)

// Sets the start-up feed pump to this many kg/s and runs it
function feedByStartUp(snapshot: Snapshot, send: Send, flow: number) {
  const set = onTheKnob(flow, START_UP_FEED_MOST)
  const off = snapshot.startUpFeedSwitch === "off"
  // A pump that is off takes neither a mode nor a flow, so it is switched on first, and only for a flow to give
  if (off && set === 0) return
  if (!snapshot.startUpFeedPump && set > 0) send({ type: "switchStartUpFeedPump", position: "on" })
  if (off && snapshot.startUpFeedMode !== "manual") send({ type: "setStartUpFeedMode", mode: "manual" })
  if (snapshot.startUpFeedSetting !== set) send({ type: "setStartUpFeedFlow", flow: set })
}

// Takes the feedwater valve and the start-up flow from level control, where they are
const feedByHand: Operate = (snapshot, send) => {
  if (snapshot.startUpFeedSwitch !== "off" && snapshot.startUpFeedMode !== "manual")
    send({ type: "setStartUpFeedMode", mode: "manual" })
  if (snapshot.feedwaterValveMode !== "manual") send({ type: "setFeedwaterValveMode", mode: "manual" })
}

function setValve(snapshot: Snapshot, send: Send, percent: number) {
  const opening = onTheKnob(percent, 100)
  if (snapshot.feedwaterValveOpening !== opening) send({ type: "setFeedwaterValveOpening", percent: opening })
}

// Holds the level on its program from what the board shows: as much feedwater as steam, and more or less for how far the
// level is off. Small flows go by the start-up feed pump, larger ones through the feedwater valve
export const holdLevel: Operate = (snapshot, send) => {
  feedByHand(snapshot, send)
  if (Math.round(snapshot.plantTime) % LEVEL_EVERY !== 0) return
  const off = snapshot.programmedLevel - snapshot.steamGeneratorLevel
  const wanted = Math.max(snapshot.steamFlow + FLOW_PER_PERCENT * off, 0)
  const onValve = snapshot.feedwaterValveOpening > 0
  if (wanted > (onValve ? TO_START_UP : TO_FEED_PUMPS)) {
    if (!snapshot.feedPumps.includes(true)) send({ type: "switchFeedPump", pump: 0, on: true })
    if (snapshot.startUpFeedPump) send({ type: "switchStartUpFeedPump", position: "off" })
    // The valve by how far the flow is from what is wanted
    const more = ((wanted - snapshot.feedPumpFlow) / FEEDWATER_VALVE_FLOW) * 100
    setValve(snapshot, send, snapshot.feedwaterValveOpening + more)
  } else {
    setValve(snapshot, send, 0)
    feedByStartUp(snapshot, send, wanted)
  }
}

// Steps an engine with this operator at the level, for tests that run a plant for a while without a scenario
export function runHolding(engine: Engine, seconds: number): Snapshot {
  for (let second = 0; second < seconds; second++) {
    holdLevel(engine.snapshot(), engine.send)
    for (let step = 0; step < 1 / STEP_SECONDS; step++) engine.step()
  }
  return engine.snapshot()
}

// °C of the coolant a plant is cooled to by hand, well below the low temperature shut-off
const COOLED_TO = 286

// A plant with a cold coolant, for tests: hot standby cooled on the steam relief valves, so that the glands stay sealed
// and the vacuum stands, with nothing left lit
export function coolBelowShutOff(): Engine {
  const engine = createEngine("hot-standby")
  const run = (seconds: number) => {
    for (let step = 0; step < seconds / STEP_SECONDS; step++) engine.step()
  }
  engine.send({ type: "setSteamReliefMode", mode: "manual" })
  engine.send({ type: "setSteamReliefOpening", percent: 5 })
  while (engine.snapshot().coolantAverage > COOLED_TO) run(10)
  engine.send({ type: "setSteamReliefOpening", percent: 0 })
  engine.send({ type: "setSteamReliefMode", mode: "automatic" })
  // Long enough for the pressures to settle
  run(600)
  engine.send({ type: "acknowledge" })
  return engine
}

// An operator who does this and holds the level of the steam generators beside it
export const holding =
  (operate?: Operate): Operate =>
  (snapshot, send) => {
    operate?.(snapshot, send)
    holdLevel(snapshot, send)
  }

// Plant times at which the operator leaves the level, with the points the valve is then off by: first short of water,
// later with too much. And the seconds they stay away
export const LEVEL_LEFT = [
  { from: 60, points: -1.5 },
  { from: 1800, points: 1.5 },
] as const
export const LEFT_FOR = 300

// Holds the level, but twice sets the valve wrong and does not look for a while, so that there is something to bring back
export const holdLevelAfterLeaving: Operate = (snapshot, send) => {
  feedByHand(snapshot, send)
  const time = Math.round(snapshot.plantTime)
  const left = LEVEL_LEFT.find(({ from }) => time >= from && time < from + LEFT_FOR)
  if (left === undefined) holdLevel(snapshot, send)
  else if (time === left.from) setValve(snapshot, send, snapshot.feedwaterValveOpening + left.points)
}

const startCoolingWater: Operate = (snapshot, send) => {
  for (const [pump, running] of snapshot.coolingWaterPumps.entries())
    if (!running) send({ type: "switchCoolingWaterPump", pump, on: true })
}

const startVacuumPumps: Operate = (snapshot, send) => {
  for (const [pump, position] of snapshot.vacuumSwitches.entries())
    if (position !== "on") send({ type: "switchVacuumPump", pump, position: "on" })
}

// One condensate pump, before steam is drawn: the feedwater comes through it
const startCondensatePump: Operate = (snapshot, send) => {
  if (!snapshot.condensatePumps.includes(true)) send({ type: "switchCondensatePump", pump: 0, on: true })
}

const startDeaeratorHeating: Operate = (snapshot, send) => {
  if (!snapshot.deaeratorHeating) send({ type: "switchDeaeratorHeating", on: true })
}

// The start-up feed pump, which the cold shutdown preset has off: level control gives its flow from here on
const startStartUpFeedPump: Operate = (snapshot, send) => {
  if (snapshot.startUpFeedSwitch !== "on") send({ type: "switchStartUpFeedPump", position: "on" })
}

// An operator who does this and starts a feed pump once the steam takes more than the start-up feed pump is used for. The
// rest of the feedwater is left to level control (ADR 0016)
export const withFeedPump =
  (operate: Operate): Operate =>
  (snapshot, send) => {
    operate(snapshot, send)
    if (snapshot.steamFlow > TO_FEED_PUMPS && !snapshot.feedPumps.includes(true))
      send({ type: "switchFeedPump", pump: 0, on: true })
  }

// Starts the reactor coolant pumps one by one, then takes residual heat removal out and lets pump heat do the rest
const warmUp: Operate = (snapshot, send) => {
  const stopped = snapshot.pumps.indexOf(false)
  if (stopped >= 0) send({ type: "switchPump", pump: stopped, on: true })
  else if (snapshot.residualHeatRemoval) send({ type: "switchResidualHeatRemoval", on: false })
}

// bar of lube oil and of lift oil from which the operator starts the turning gear. The gear needs less lube oil, but
// below this the turning rotor is warned of
const GEAR_LUBE_OIL = 0.9
const GEAR_JACKING_OIL = 60

// The oil pumps and, once their pressure is up, the turning gear, so that the rotor turns (ADR 0020)
const startTurningGear: Operate = (snapshot, send) => {
  if (!snapshot.lubeOilPump) send({ type: "switchLubeOilPump", position: "on" })
  // The jacking oil pump needs lube oil pressure
  const bearingsOiled = snapshot.lubeOilPressure >= GEAR_LUBE_OIL / 3
  if (!snapshot.jackingOilPump && bearingsOiled) send({ type: "switchJackingOilPump", on: true })
  const oiled = snapshot.lubeOilPressure >= GEAR_LUBE_OIL && snapshot.jackingOilPressure >= GEAR_JACKING_OIL
  if (!snapshot.turningGear && oiled) send({ type: "switchTurningGear", on: true })
}

// bar in the steam generators from which the operator opens the gland steam: where the seals work
const SEAL_FROM = 8

// The main steam isolation valves, which the cold shutdown preset has shut: without them the glands get no steam and
// the bypass passes nothing
const openIsolationValves: Operate = (snapshot, send) => {
  if (!snapshot.isolationValves) send({ type: "switchIsolationValves", open: true })
}

// Turns the rotor and seals its glands once there is steam for it. Without that the vacuum pumps reach about 300 mbar
const sealGlands: Operate = (snapshot, send) => {
  startTurningGear(snapshot, send)
  const ready = snapshot.rotorSpeed > 0 && snapshot.steamPressure >= SEAL_FROM
  if (!snapshot.glandSteam && ready) send({ type: "switchGlandSteam", open: true })
}

// Gets the condenser ready and heats up. All of the condenser at once, so that the heat-up itself does not start later
export const heatUp: Operate = (snapshot, send) => {
  openIsolationValves(snapshot, send)
  startCoolingWater(snapshot, send)
  startVacuumPumps(snapshot, send)
  startCondensatePump(snapshot, send)
  sealGlands(snapshot, send)
  startDeaeratorHeating(snapshot, send)
  startStartUpFeedPump(snapshot, send)
  warmUp(snapshot, send)
}

// The operator who forgets the vacuum
export const heatUpWithoutVacuum: Operate = (snapshot, send) => {
  openIsolationValves(snapshot, send)
  startCoolingWater(snapshot, send)
  startCondensatePump(snapshot, send)
  startDeaeratorHeating(snapshot, send)
  startStartUpFeedPump(snapshot, send)
  warmUp(snapshot, send)
}

// The operator who forgets the start-up feed pump
export const heatUpWithoutFeed: Operate = (snapshot, send) => {
  openIsolationValves(snapshot, send)
  startCoolingWater(snapshot, send)
  startVacuumPumps(snapshot, send)
  startCondensatePump(snapshot, send)
  sealGlands(snapshot, send)
  startDeaeratorHeating(snapshot, send)
  warmUp(snapshot, send)
}

// Makes the condenser ready from cold: heats up until the glands can be sealed, then starts the vacuum pumps. Residual
// heat removal comes out before the reactor coolant pumps, so that nothing warns
export const pullVacuum: Operate = (snapshot, send) => {
  openIsolationValves(snapshot, send)
  startCoolingWater(snapshot, send)
  startCondensatePump(snapshot, send)
  startStartUpFeedPump(snapshot, send)
  sealGlands(snapshot, send)
  if (snapshot.glandSteam) startVacuumPumps(snapshot, send)
  if (snapshot.residualHeatRemoval) send({ type: "switchResidualHeatRemoval", on: false })
  else warmUp(snapshot, send)
}

// bar the pressure has arrived at once the heat-up is over
const ARRIVED = 154

// Cold shutdown to about 30 %: heats up, approaches critical from hot standby, then raises and holds. The stage follows
// from the snapshot: once a shutdown bank has left the bottom or the reactor is critical, nothing leads back
export const startUp: Operate = (snapshot, send) => {
  if (snapshot.power >= HOLD_POWER) return raise(snapshot, send)
  const withdrawing = snapshot.rods.SA.some((percent) => percent > 0)
  const hotStandby = snapshot.steamFlow > 0 && snapshot.pressure > ARRIVED
  if (withdrawing || hotStandby) approach(snapshot, send)
  else heatUp(snapshot, send)
}

// pcm below critical at which the rods are left and dilution takes over
const DILUTE_FROM = -400
// More water than is needed; the operator stops it
const PLENTY = 20_000

const diluting = ({ log }: Snapshot) => log.some((entry) => entry.text.startsWith("Diluting started"))

// Shutdown banks, then the sequence until close, and the rest of the way by dilution
export const approachByDilution: Operate = (snapshot, send) => {
  block(snapshot, send, ["source-range"])
  if (diluting(snapshot)) {
    // A little above critical, so that the power climbs, and levelled off with the rods once it is high enough
    if (snapshot.injection !== null) {
      if (snapshot.reactivity > 30) send({ type: "stopInjection" })
    } else lever(snapshot, send, snapshot.power >= 1.2 * HOLD_POWER && snapshot.reactivity > 0 ? "in" : null)
    return
  }
  const bank = SHUTDOWN.find((name) => snapshot.rods[name].some((percent) => percent < 100))
  select(snapshot, send, bank ?? "sequence")
  if (bank !== undefined || snapshot.reactivity < DILUTE_FROM) return lever(snapshot, send, "out")
  lever(snapshot, send, null)
  if (snapshot.moving.length === 0) send({ type: "startInjection", kind: "dilute", litres: PLENTY })
}

// Dilutes with all rods in and then only watches
export const diluteShutDown =
  (litres: number): Operate =>
  (snapshot, send) => {
    if (snapshot.plantTime === 0) send({ type: "startInjection", kind: "dilute", litres })
  }

export const withdrawCold: Operate = (snapshot, send) => {
  if (snapshot.plantTime === 1) send({ type: "selectRods", selection: "SA" })
  if (snapshot.plantTime === 2) send({ type: "moveRods", direction: "out" })
}

// Once scrammed, only resets
const resetOnceIn: Operate = (snapshot, send) => {
  if (snapshot.lever === null && snapshot.rods.SA[0] === 0) send({ type: "resetScram" })
}

// Never lets the lever go until the scram, and after the reset does nothing more
export const withdrawContinuously: Operate = (snapshot, send) => {
  if (snapshot.scram !== null) return resetOnceIn(snapshot, send)
  if (snapshot.log.some((entry) => entry.kind === "scram")) return
  // The lever is moved on to the next rods once a bank is out
  const bank = SHUTDOWN.find((name) => (snapshot.rods[name][0] as number) < 100)
  select(snapshot, send, bank ?? "sequence")
  if (snapshot.lever === null) send({ type: "moveRods", direction: "out" })
}

export const swapPreset: Operate = (snapshot, send) => {
  if (snapshot.preset === "cold-shutdown" && snapshot.plantTime === 300)
    send({ type: "loadPreset", preset: "hot-standby" })
}

// Switches pressure control off, and at the given time tries a pump and switches it on again
export const loseAndRestorePressureControl =
  (restoreAt: number): Operate =>
  (snapshot, send) => {
    if (snapshot.plantTime === 0) send({ type: "switchPressureControl", on: false })
    if (snapshot.plantTime === restoreAt) {
      send({ type: "switchPump", pump: 0, on: true })
      send({ type: "switchPressureControl", on: true })
    }
  }

export const startPumps: Operate = (snapshot, send) => {
  if (snapshot.plantTime === 1800)
    for (const pump of [0, 1, 2, 3]) send({ type: "switchPump", pump, on: true })
}

// Raises power as in the golden path, then stops pump 1 and only watches
export const losePump =
  (lostAt: number): Operate =>
  (snapshot, send) => {
    if (snapshot.plantTime < lostAt) raise(snapshot, send)
    else if (snapshot.plantTime === lostAt) {
      send({ type: "releaseRods" })
      send({ type: "switchPump", pump: 0, on: false })
    }
  }

// kg/s of steam the operator takes by hand at 10 %: the preset's 158.43 and 57 more, which is 3 % of full load
export const STEAM_BY_HAND = 215.43
// Plant time at which the bypass is operated, and how often the opening is trimmed after that, both in seconds
export const BY_HAND_AT = 60
const TRIM_EVERY = 300

// Takes the bypass in manual and trims its opening until the steam flow is as wanted. The pressure falls as more is
// taken, so one setting is not enough
export const takeMoreSteam: Operate = (snapshot, send) => {
  const since = Math.round(snapshot.plantTime) - BY_HAND_AT
  if (since < 0 || since % TRIM_EVERY !== 0) return
  if (snapshot.bypassMode !== "manual") send({ type: "setBypassMode", mode: "manual" })
  const percent = (snapshot.bypassOpening * STEAM_BY_HAND) / snapshot.steamFlow
  send({ type: "setBypassOpening", percent })
}

// bar the operator lowers the setpoint to: its saturation temperature stays above 289.4 °C
export const LOWERED_SETPOINT = 74

export const lowerSetpoint: Operate = (snapshot, send) => {
  if (snapshot.plantTime === BY_HAND_AT) send({ type: "setBypassSetpoint", bar: LOWERED_SETPOINT })
}

// Percent open the operator sets at 10 %, far past what holds the coolant above the shut-off
export const OPENED_FAR = 60

// Opens the bypass far by hand and then only watches
export const openBypassFar: Operate = (snapshot, send) => {
  if (snapshot.plantTime !== BY_HAND_AT) return
  send({ type: "setBypassMode", mode: "manual" })
  send({ type: "setBypassOpening", percent: OPENED_FAR })
}

// K the saturation temperature of the setpoint is lowered by each time, and the seconds between: 48 K/h
const COOL_STEP = 8
const COOL_EVERY = 600
// The last step is smaller, as residual heat removal is about to take over: below this coolant average in °C, by this
// many K. The cold water of the start-up feed pump takes more heat, which puts the bypass near its limit on a full step
const COOL_END = 180
const COOL_STEP_END = 4
// bar: the lowest setpoint
const LOWEST_SETPOINT = BYPASS_SETPOINT_RANGE[0]

// bar in the steam generators below which the operator breaks the vacuum on the way down, just before the seals are lost
const BREAK_AT = 8.5

// Once residual heat removal has taken over, the condenser is no longer needed: vacuum pumps off, then the gland steam
// shut, so that the air comes in. The override goes too, with which a high condenser pressure would still be warned of
const breakVacuum: Operate = (snapshot, send) => {
  if (!snapshot.glandSteam || snapshot.steamPressure >= BREAK_AT || snapshot.bypassOpening > 0) return
  for (const [pump, position] of snapshot.vacuumSwitches.entries())
    if (position !== "off") send({ type: "switchVacuumPump", pump, position: "off" })
  if (snapshot.bypassOverride) send({ type: "switchBypassOverride", on: false })
  send({ type: "switchGlandSteam", open: false })
}

// Cools down from hot standby: switches the override on, lowers the setpoint step by step, and takes residual heat
// removal in service as soon as it is no longer blocked, after which the bypass is left alone
export const coolDown: Operate = (snapshot, send) => {
  if (snapshot.residualHeatRemoval) return breakVacuum(snapshot, send)
  if (!snapshot.residualHeatRemovalBlocked) {
    send({ type: "switchResidualHeatRemoval", on: true })
    return
  }
  if (Math.round(snapshot.plantTime) % COOL_EVERY !== BY_HAND_AT) return
  if (!snapshot.bypassOverride) send({ type: "switchBypassOverride", on: true })
  const step = snapshot.coolantAverage < COOL_END ? COOL_STEP_END : COOL_STEP
  const next = saturationPressure(saturationTemperature(snapshot.bypassSetpoint) - step)
  send({ type: "setBypassSetpoint", bar: Math.max(next, LOWEST_SETPOINT) })
}

// Plant time at which the steam relief valves are taken in hand, one minute after the cooling water pumps are stopped
export const RELIEF_FROM = 120
// °C of the coolant in hot standby, and the K/h it is cooled at, which the valves are rated for
export const RELIEF_COOL_FROM = 291.7
export const RELIEF_COOL_RATE = 28
// Seconds from one move of the knob to the next
export const RELIEF_EVERY = 600
// Percent open at the first move, when there is no steam flow yet to go by
const RELIEF_FIRST_OPENING = 3
// kg/s of steam that cools at about that rate, and the step: kg/s more or less for each K behind or ahead of it
const RELIEF_COOL_FLOW = 14
const RELIEF_FLOW_PER_KELVIN = 1

export const stopCoolingWater: Operate = (snapshot, send) => {
  for (const pump of snapshot.coolingWaterPumps.keys())
    send({ type: "switchCoolingWaterPump", pump, on: false })
}

// Every ten minutes, trims the opening to the steam flow wanted: a little more when the coolant is behind the line and
// less when ahead
const trimRelief: Operate = (snapshot, send) => {
  const since = Math.round(snapshot.plantTime) - RELIEF_FROM
  if (since < 0 || since % RELIEF_EVERY !== 0) return
  if (snapshot.steamReliefValveMode !== "manual") send({ type: "setSteamReliefMode", mode: "manual" })
  const behind = snapshot.coolantAverage - (RELIEF_COOL_FROM - (RELIEF_COOL_RATE * since) / 3600)
  const wanted = Math.max(RELIEF_COOL_FLOW + RELIEF_FLOW_PER_KELVIN * behind, 0)
  const opening = snapshot.steamReliefValveOpening
  const percent = opening > 0 ? (opening * wanted) / snapshot.steamFlow : RELIEF_FIRST_OPENING
  send({ type: "setSteamReliefOpening", percent: Math.min(Math.round(percent), 100) })
}

// Loses the condenser and cools down on the steam relief valves by hand. When residual heat removal can take over, it is
// taken in service and the valves are shut
export const coolDownOnRelief: Operate = (snapshot, send) => {
  if (Math.round(snapshot.plantTime) === BY_HAND_AT) stopCoolingWater(snapshot, send)
  if (snapshot.residualHeatRemoval) {
    breakVacuum(snapshot, send)
    if (snapshot.steamReliefValveOpening > 0) send({ type: "setSteamReliefOpening", percent: 0 })
  } else if (!snapshot.residualHeatRemovalBlocked) send({ type: "switchResidualHeatRemoval", on: true })
  else trimRelief(snapshot, send)
}

// Raises power as in the golden path, then shuts the bypass by hand, with a scram at the same moment or without one
export const shutBypass =
  (shutAt: number, scram: boolean): Operate =>
  (snapshot, send) => {
    if (snapshot.plantTime < shutAt) raise(snapshot, send)
    else if (snapshot.plantTime === shutAt) {
      send({ type: "releaseRods" })
      send({ type: "setBypassMode", mode: "manual" })
      send({ type: "setBypassOpening", percent: 0 })
      if (scram) send({ type: "scram" })
    }
  }

// Seconds from one cooling water pump stopped to the next
export const COOLING_STOP_EVERY = 120

// Raises power as in the golden path, then stops the cooling water pumps one by one and only watches
export const loseCoolingWater =
  (from: number): Operate =>
  (snapshot, send) => {
    if (snapshot.plantTime < from) return raise(snapshot, send)
    if (snapshot.plantTime === from) send({ type: "releaseRods" })
    const pump = (snapshot.plantTime - from) / COOLING_STOP_EVERY
    if (Number.isInteger(pump) && pump < snapshot.coolingWaterPumps.length)
      send({ type: "switchCoolingWaterPump", pump, on: false })
  }

// Loses the condenser and lets all the steam the relief valves pass go, without touching the reactor
export const drainCondensate: Operate = (snapshot, send) => {
  if (snapshot.plantTime !== 0) return
  stopCoolingWater(snapshot, send)
  send({ type: "setSteamReliefMode", mode: "manual" })
  send({ type: "setSteamReliefOpening", percent: 100 })
}

// Plant time at which the condensate pumps are stopped
export const CONDENSATE_STOPPED_AT = 60

export const stopCondensatePumps: Operate = (snapshot, send) => {
  if (snapshot.plantTime !== CONDENSATE_STOPPED_AT) return
  for (const pump of snapshot.condensatePumps.keys()) send({ type: "switchCondensatePump", pump, on: false })
}

// Seconds from one short pull on the lever to the next on natural circulation
const NATURAL_PULL_EVERY = 10

// Stops all pumps, then raises power by one second of withdrawal at a time until the scram
export const raiseOnNaturalCirculation: Operate = (snapshot, send) => {
  const time = Math.round(snapshot.plantTime)
  if (time === 0) {
    for (const pump of [0, 1, 2, 3]) send({ type: "switchPump", pump, on: false })
    select(snapshot, send, "sequence")
  }
  if (snapshot.scram !== null) return
  lever(snapshot, send, time % NATURAL_PULL_EVERY === 0 && !rising(snapshot) ? "out" : null)
}

// Stops all pumps at once, leaves the scram to the protections and then tries the reset every second
export const tripAllPumps: Operate = (snapshot, send) => {
  if (snapshot.plantTime === 0) for (const pump of [0, 1, 2, 3]) send({ type: "switchPump", pump, on: false })
  else if (snapshot.scram !== null) send({ type: "resetScram" })
}

// Plant time at which the feed pumps are stopped
export const FEED_STOPPED_AT = 60

// With the start-up feed pump off, so that nothing takes over
export const stopFeedPumps: Operate = (snapshot, send) => {
  if (snapshot.plantTime !== FEED_STOPPED_AT) return
  send({ type: "switchStartUpFeedPump", position: "off" })
  for (const pump of snapshot.feedPumps.keys()) send({ type: "switchFeedPump", pump, on: false })
}

// Plant time at which the feedwater valve is opened too far by hand, and the percent it is left at
export const LEFT_OPEN_AT = 60
const LEFT_OPEN = 20

export const leaveValveOpen: Operate = (snapshot, send) => {
  if (snapshot.plantTime !== LEFT_OPEN_AT) return
  send({ type: "setFeedwaterValveMode", mode: "manual" })
  setValve(snapshot, send, LEFT_OPEN)
}

// Raises power as in the golden path on one feed pump, then loses that pump and only watches
export const loseFeedPump =
  (lostAt: number): Operate =>
  (snapshot, send) => {
    if (snapshot.plantTime < lostAt) raise(snapshot, send)
    else if (snapshot.plantTime === lostAt) {
      send({ type: "releaseRods" })
      send({ type: "switchFeedPump", pump: 0, on: false })
    }
  }

// Percent bank C is pulled to before the dilution: about its place in a critical core without xenon
const XENON_START_C = 31
// Litres of boric acid in one go once the rods are further in than that
const BORATE_BATCH = 300
// ppm the boron is brought back to after a shutdown, as the procedure says, and the seconds waited before
export const SHUTDOWN_BORON = 825
export const BORATE_AFTER = 1800
// More than either injection takes; the operator stops it
const PLENTY_OF_WATER = 300_000
const PLENTY_OF_ACID = 30_000

const logged = ({ log }: Snapshot, start: string) => log.some((entry) => entry.text.startsWith(start))

// Shutdown banks out, bank C to its place, then dilutes until just above critical
const diluteAgainstXenon: Operate = (snapshot, send) => {
  if (logged(snapshot, "Diluting started")) {
    if (snapshot.reactivity > 30) send({ type: "stopInjection" })
    return
  }
  const bank = SHUTDOWN.find((name) => snapshot.rods[name].some((percent) => percent < 100))
  select(snapshot, send, bank ?? "sequence")
  if (bank !== undefined || (snapshot.rods.C[0] as number) < XENON_START_C)
    return lever(snapshot, send, "out")
  lever(snapshot, send, null)
  if (snapshot.moving.length === 0) send({ type: "startInjection", kind: "dilute", litres: PLENTY_OF_WATER })
}

// Raises to the held power and borates a little whenever the rods have had to go further in than they started
const holdAgainstXenon: Operate = (snapshot, send) => {
  raise(snapshot, send)
  const rodsFarIn = (snapshot.rods.C[0] as number) < XENON_START_C
  if (snapshot.power > RAISED_POWER - 5 && snapshot.injection === null && rodsFarIn)
    send({ type: "startInjection", kind: "borate", litres: BORATE_BATCH })
}

// Scrams, and later borates back
const shutDownAndBorate =
  (shutAt: number): Operate =>
  (snapshot, send) => {
    const since = Math.round(snapshot.plantTime) - shutAt
    if (since === 0) {
      send({ type: "stopInjection" })
      send({ type: "scram" })
    } else if (since === BORATE_AFTER)
      send({ type: "startInjection", kind: "borate", litres: PLENTY_OF_ACID })
    else if (since > BORATE_AFTER && snapshot.boron >= SHUTDOWN_BORON) send({ type: "stopInjection" })
  }

// Goes critical against xenon by dilution, raises and holds the power while the xenon decays, and at the given time
// shuts down and borates
export const againstXenon =
  (shutAt: number): Operate =>
  (snapshot, send) => {
    if (Math.round(snapshot.plantTime) >= shutAt) return shutDownAndBorate(shutAt)(snapshot, send)
    block(snapshot, send, ["source-range"])
    if (logged(snapshot, "Diluting stopped")) holdAgainstXenon(snapshot, send)
    else diluteAgainstXenon(snapshot, send)
  }

// Percent power the exercise "Critical at the peak" is held at
export const PEAK_POWER = 1
// Percent bank C is left below which the operator borates, so that the rods come back out
export const PEAK_C_LOW = 20

// pcm the operator aims for: +40 to climb, less when nearly there, 0 on power and -10 above it
function onOnePercent({ power }: Snapshot) {
  if (power < 0.9 * PEAK_POWER) return 40
  if (power < 0.95 * PEAK_POWER) return 10
  return power > 1.05 * PEAK_POWER ? -10 : 0
}

// Raises to 1 % and holds it with the rods while the xenon falls, borating a little when they have gone far in. Level
// control does the feedwater, through the start-up feed pump
export const holdOnePercent: Operate = (snapshot, send) => {
  select(snapshot, send, "sequence")
  const target = onOnePercent(snapshot)
  if (snapshot.reactivity < target - 5 && !rising(snapshot)) lever(snapshot, send, "out")
  else lever(snapshot, send, snapshot.reactivity > target + 5 ? "in" : null)
  if ((snapshot.rods.C[0] as number) < PEAK_C_LOW && snapshot.injection === null)
    send({ type: "startInjection", kind: "borate", litres: BORATE_BATCH })
}

// Plant time at which the run-up has long been over: 10 minutes to 3000 rpm and 5 held there
export const AT_SPEED = 900

const stepIn: Operate = (_snapshot, send) => {
  send({ type: "resetTurbine" })
  send({ type: "setTurbineSpeed", speed: 3000 })
}

// Resets the turbine, runs it up to 3000 rpm, does this once it is there and then only watches
export const atSpeed =
  (then: Operate): Operate =>
  (snapshot, send) => {
    const time = Math.round(snapshot.plantTime)
    if (time === 0) stepIn(snapshot, send)
    else if (time === AT_SPEED) then(snapshot, send)
  }

// rpm off a stop at which the operator goes on to the next
const AT_STOP = 1

// Resets, then picks 500, 1500 and 3000 rpm, each once the rotor is at the one before, and holds the last
export const runUp: Operate = (snapshot, send) => {
  if (snapshot.turbineTripped) send({ type: "resetTurbine" })
  const { turbineSpeedSetting: setting, rotorSpeed } = snapshot
  const reached = (speed: number) => rotorSpeed > speed - AT_STOP
  if (setting === null) send({ type: "setTurbineSpeed", speed: 500 })
  else if (setting === 500 && reached(500)) send({ type: "setTurbineSpeed", speed: 1500 })
  else if (setting === 1500 && reached(1500)) send({ type: "setTurbineSpeed", speed: 3000 })
}

// At speed: the lube oil pump to standby, and a minute later a trip by hand. Then it only watches
export const tripAtSpeed: Operate = (snapshot, send) => {
  const time = Math.round(snapshot.plantTime)
  if (time === 0) stepIn(snapshot, send)
  else if (time === AT_SPEED - 60) send({ type: "switchLubeOilPump", position: "standby" })
  else if (time === AT_SPEED) send({ type: "tripTurbine" })
}

// Runs up to 3000 rpm and, once there, tries to pull a shutdown bank
export const runUpAndWithdraw = atSpeed((_snapshot, send) => {
  send({ type: "selectRods", selection: "SA1" })
  send({ type: "moveRods", direction: "out" })
})

export const testOverspeed: Operate = (_snapshot, send) => {
  send({ type: "setTurbineSpeed", speed: "overspeed" })
}

export const shutGlandSteam: Operate = (_snapshot, send) => {
  send({ type: "switchGlandSteam", open: false })
}

export const shutIsolationValves: Operate = (_snapshot, send) => {
  send({ type: "switchIsolationValves", open: false })
}

export const tripWithoutLubeOilPump: Operate = (_snapshot, send) => {
  send({ type: "switchLubeOilPump", position: "off" })
  send({ type: "tripTurbine" })
}

export const scramByHand: Operate = (_snapshot, send) => {
  send({ type: "scram" })
}

// Seconds at speed after which the loading has long reached its setpoint
export const LOADED = AT_SPEED + 600

// Seconds before ARM at which the operator trims the speed to 3002 rpm (A)
const TRIM_AHEAD = 10

// Runs up, trims, closes the breaker at speed and takes the turbine load to this percent at 5 %/min, with the startup
// scrams blocked. The breaker closes within half a minute. Before ARM and once loaded it may do one thing more
export const loadTo =
  (percent: number, then?: Operate, before?: Operate): Operate =>
  (snapshot, send) => {
    block(snapshot, send, STARTUP)
    const time = Math.round(snapshot.plantTime)
    if (time === 0) stepIn(snapshot, send)
    else if (time === AT_SPEED - TRIM_AHEAD) {
      send({ type: "trimSpeed", by: 1 })
      send({ type: "trimSpeed", by: 1 })
    } else if (time === AT_SPEED) {
      before?.(snapshot, send)
      send({ type: "closeBreaker" })
      send({ type: "setLoadRate", rate: 5 })
      send({ type: "setLoadSetpoint", percent })
    } else if (time === LOADED) then?.(snapshot, send)
  }

// K the coolant may be off the reference temperature of ADR 0022 before the operator moves the rods, and seconds from
// one short pull to the next (A)
const OFF_REFERENCE = 1
const PULL_AT_LOAD_EVERY = 5

// Loads with the rods following the reference temperature
export const loadOnReference =
  (percent: number, before?: Operate): Operate =>
  (snapshot, send) => {
    loadTo(percent, undefined, before)(snapshot, send)
    if (!snapshot.breakerClosed) return
    select(snapshot, send, "sequence")
    const off = snapshot.coolantAverage - snapshot.referenceTemperature
    const pull = Math.abs(off) > OFF_REFERENCE && Math.round(snapshot.plantTime) % PULL_AT_LOAD_EVERY === 0
    lever(snapshot, send, pull ? (off < 0 ? "out" : "in") : null)
  }

// Seconds after AT_SPEED of each thing the operator does: ARM untrimmed, then twice ARM trimmed, the first time with
// the speed lowered again while it waits (A)
const SYNCHRONISE_AT = { early: 0, raise: 10, close: 20, lower: 25, again: 40, closeAgain: 50 } as const

// Runs up and presses ARM out of speed, takes the speed out of the band while ARM waits, and then does it right
export const closeOutOfSpeed: Operate = (snapshot, send) => {
  const time = Math.round(snapshot.plantTime)
  const after = time - AT_SPEED
  const trim = (by: -1 | 1) => {
    send({ type: "trimSpeed", by })
    send({ type: "trimSpeed", by })
  }
  if (time === 0) stepIn(snapshot, send)
  else if (after === SYNCHRONISE_AT.raise || after === SYNCHRONISE_AT.again) trim(1)
  else if (after === SYNCHRONISE_AT.lower) trim(-1)
  else if (
    after === SYNCHRONISE_AT.early ||
    after === SYNCHRONISE_AT.close ||
    after === SYNCHRONISE_AT.closeAgain
  )
    send({ type: "closeBreaker" })
}

// Plant time at which the loading with the rods has long settled
export const SETTLED = LOADED + 300

const secondCondensatePump: Operate = (_snapshot, send) => {
  send({ type: "switchCondensatePump", pump: 1, on: true })
}

// Loads with the rods on the reference temperature and, once settled, stops them and does this
export const settledOnLoad =
  (percent: number, then: Operate): Operate =>
  (snapshot, send) => {
    loadOnReference(percent, secondCondensatePump)(snapshot, send)
    if (Math.round(snapshot.plantTime) !== SETTLED) return
    send({ type: "releaseRods" })
    then(snapshot, send)
  }

export const tripByHand: Operate = (_snapshot, send) => {
  send({ type: "tripTurbine" })
}

// Loads as settledOnLoad does, takes the bypass on the coolant temperature once loaded, and trips by hand
export const tripOnTemperature =
  (percent: number): Operate =>
  (snapshot, send) => {
    if (Math.round(snapshot.plantTime) === LOADED) send({ type: "setBypassSignal", signal: "temperature" })
    settledOnLoad(percent, tripByHand)(snapshot, send)
  }

export const openBreaker: Operate = (_snapshot, send) => {
  send({ type: "openBreaker" })
}

export const bypassByHand: Operate = (_snapshot, send) => {
  send({ type: "setBypassMode", mode: "manual" })
}

// Tries to withdraw the control banks
export const withdrawControlBanks: Operate = (_snapshot, send) => {
  send({ type: "selectRods", selection: "sequence" })
  send({ type: "moveRods", direction: "out" })
}

// Unloads at 5 %/min to the minimum and, once there, opens the breaker
export const unloadAndOpen =
  (percent: number): Operate =>
  (snapshot, send) => {
    loadTo(percent)(snapshot, send)
    if (Math.round(snapshot.plantTime) < LOADED) return
    if (snapshot.breakerClosed && snapshot.turbineLoad > 5.01) {
      if (snapshot.loadSetpoint !== 5) {
        send({ type: "setLoadRate", rate: 5 })
        send({ type: "setLoadSetpoint", percent: 5 })
      }
    } else if (snapshot.breakerClosed) send({ type: "openBreaker" })
  }

// Percent turbine load at which the second condensate pump is started (A)
const SECOND_PUMP_FROM = 40
// rpm of speed trim at which ARM is pressed, and rpm off 3000 within which the speed is trimmed (A)
const TRIM_TO_CLOSE = 2
const TRIM_FROM = 1

// Resets, runs up to 3000 rpm, trims the speed and presses ARM once the speed has followed
function synchronise(snapshot: Snapshot, send: Send) {
  if (snapshot.turbineSpeedSetting !== 3000) stepIn(snapshot, send)
  else if (snapshot.turbineSpeedTrim < TRIM_TO_CLOSE) {
    if (snapshot.rotorSpeed > 3000 - TRIM_FROM) send({ type: "trimSpeed", by: 1 })
  } else if (snapshot.rotorSpeed > 3000 + TRIM_FROM && !snapshot.closeWaiting) send({ type: "closeBreaker" })
}

// Loads at 1 %/min, as the procedure does: the rods stand until the bypass is shut and then follow the reference
export const loadUp =
  (percent: number): Operate =>
  (snapshot, send) => {
    block(snapshot, send, STARTUP)
    if (!snapshot.breakerClosed) return synchronise(snapshot, send)
    if (snapshot.loadSetpoint !== percent) send({ type: "setLoadSetpoint", percent })
    if (snapshot.turbineLoad > SECOND_PUMP_FROM && !snapshot.condensatePumps[1])
      send({ type: "switchCondensatePump", pump: 1, on: true })
    select(snapshot, send, "sequence")
    const off = snapshot.coolantAverage - snapshot.referenceTemperature
    const pull = Math.abs(off) > OFF_REFERENCE && Math.round(snapshot.plantTime) % PULL_AT_LOAD_EVERY === 0
    lever(snapshot, send, pull && snapshot.bypassOpening === 0 ? (off < 0 ? "out" : "in") : null)
  }

// Loads as loadUp does, at this time lets the rods stand and trips the turbine by hand, and then only watches
export const tripOnLoad =
  (percent: number, at: number): Operate =>
  (snapshot, send) => {
    const time = Math.round(snapshot.plantTime)
    if (time < at) loadUp(percent)(snapshot, send)
    else if (time === at) {
      send({ type: "releaseRods" })
      send({ type: "tripTurbine" })
    }
  }

// Plant times of the way from 60 to 100 %, after the load up to 60 %: the borating of chapter 6, then the second feed
// pump, the bypass on temperature and the reheater, the dilution that makes room for the rods, and the load (A)
export const BORATE_AT = 68 * 60
export const FULL_PUMPS_AT = 80 * 60
export const ROOM_AT = 84 * 60
export const RAISE_AT = 90 * 60
// Litres the operator stops each injection at
const BORATED = 1000
const DILUTED = 1500

// Loads as loadUp does to 60 %, and then goes on to 100 % as chapter 7 of the procedure does
export const raiseToFull: Operate = (snapshot, send) => {
  const time = Math.round(snapshot.plantTime)
  loadUp(time < RAISE_AT ? 60 : 100)(snapshot, send)
  const { injection } = snapshot
  const enough = injection?.kind === "borate" ? BORATED : DILUTED
  if (injection !== null && injection.injected >= enough) send({ type: "stopInjection" })
  if (time === BORATE_AT) send({ type: "startInjection", kind: "borate", litres: 3500 })
  else if (time === FULL_PUMPS_AT) {
    send({ type: "switchFeedPump", pump: 1, on: true })
    send({ type: "setBypassSignal", signal: "temperature" })
    send({ type: "switchReheaterSteam", on: true })
  } else if (time === ROOM_AT) send({ type: "startInjection", kind: "dilute", litres: 5000 })
  else if (time === RAISE_AT) send({ type: "setLoadRate", rate: 3 })
}

// Plant time at which a run from 100 % is disturbed: a minute, to see that it stood
export const DISTURBED_AT = 60

// Does this a minute into the run and then only watches
export const disturbed =
  (then: Operate): Operate =>
  (snapshot, send) => {
    if (Math.round(snapshot.plantTime) === DISTURBED_AT) then(snapshot, send)
  }

// The step of the turbine load that no operator can make (ADR 0023)
export const dropLoad =
  (percent: number): Operate =>
  (_snapshot, send) => {
    send({ type: "scenarioLoadDrop", percent })
  }

// Drops the load and, this many seconds later, holds IN until the bypass is shut and then follows the reference
export const dropLoadAndRods =
  (percent: number, after: number): Operate =>
  (snapshot, send) => {
    disturbed(dropLoad(percent))(snapshot, send)
    if (Math.round(snapshot.plantTime) < DISTURBED_AT + after) return
    select(snapshot, send, "sequence")
    if (snapshot.bypassOpening > 0) return lever(snapshot, send, "in")
    const off = snapshot.coolantAverage - snapshot.referenceTemperature
    const pull = Math.abs(off) > OFF_REFERENCE && Math.round(snapshot.plantTime) % PULL_AT_LOAD_EVERY === 0
    lever(snapshot, send, pull ? (off < 0 ? "out" : "in") : null)
  }

export const stopBothFeedPumps: Operate = (snapshot, send) => {
  for (const pump of snapshot.feedPumps.keys()) send({ type: "switchFeedPump", pump, on: false })
}

export const stopOneFeedPump: Operate = (_snapshot, send) => {
  send({ type: "switchFeedPump", pump: 1, on: false })
}

// Seconds the reheater stays off before it is switched on again
export const REHEATER_OFF_FOR = 900

export const reheaterOffAndOn: Operate = (snapshot, send) => {
  const since = Math.round(snapshot.plantTime) - DISTURBED_AT
  if (since === 0) send({ type: "switchReheaterSteam", on: false })
  else if (since === REHEATER_OFF_FOR) send({ type: "switchReheaterSteam", on: true })
}

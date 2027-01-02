/**
 * The engine: a plain step of plant time behind commands and snapshots (ADR 0001, 0008).
 * No React and no knowledge of the board; a lint rule enforces that. The rod drive, the core, the primary loop, the boron,
 * the turbine, the generator and the protections have their own modules.
 */
import { createBoron } from "./boron.ts"
import type { BypassMode, BypassSignal } from "./bypass.ts"
import type { Injection, InjectionKind } from "./boron.ts"
import { createCore } from "./core/core.ts"
import type { CoreSnapshot } from "./core/core.ts"
import { coldShutdownMargin } from "./core/reactivity.ts"
import type { Conditions } from "./core/reactivity.ts"
import type { FeedwaterValveMode } from "./feedwaterValve.ts"
import { FULL_LOAD_TURBINE_STEAM } from "./feedwater.ts"
import { createGenerator } from "./generator.ts"
import type { GeneratorReadout, LoadRate } from "./generator.ts"
import { COOLANT_PROGRAMME, referenceTemperature } from "./reference.ts"
import type { CoolantProgramme } from "./reference.ts"
import { createGlandSteam } from "./glandSteam.ts"
import type { GlandSteamReadout } from "./glandSteam.ts"
import type { HotwellValve, ValveSwitch } from "./hotwell.ts"
import { PUMP_COUNT } from "./loop.ts"
import { PRESET_NAMES, PRESETS, presetState } from "./presets.ts"
import type { PlantState, PresetId, Start } from "./presets.ts"
import { createPrimaryLoop } from "./primary.ts"
import type { PrimaryReadout } from "./primary.ts"
import { EXHAUST_MOISTURE_ZONES, TURBINE_OIL_ZONES } from "./protection/limits.ts"
import type { ExhaustMoistureZone, TurbineOilZone } from "./protection/limits.ts"
import { createProtection } from "./protection/protection.ts"
import type { ProtectionSnapshot } from "./protection/protection.ts"
import { turbineTripCause } from "./protection/turbineTrips.ts"
import type { StartUpFeedMode, StartUpFeedSwitch } from "./startUpFeedPump.ts"
import { createRotor, RATED_SPEED } from "./rotor.ts"
import type { RotorEnergy } from "./rotor.ts"
import { createSpeedControl } from "./speedControl.ts"
import type { SpeedControlReadout, TurbineSetting } from "./speedControl.ts"
import { createTurbineOil } from "./turbineOil.ts"
import type { LubeOilSwitch, TurbineOilReadout } from "./turbineOil.ts"
import { createTurningGear, GEAR_SPEED } from "./turningGear.ts"
import type { TurningGearReadout } from "./turningGear.ts"
import type { ScramId, Readings } from "./protection/scrams.ts"
import { createRodDrive } from "./rods/drive.ts"
import type { RodSelection, RodSnapshot } from "./rods/drive.ts"
import type { Direction } from "./rods/sequence.ts"
import { formatLimitValue, reachedLimit, SESSION_LIMITS } from "./sessionEnd.ts"
import type { SessionEnd } from "./sessionEnd.ts"
import type { SteamReliefMode } from "./steamValves.ts"
import type { VacuumSwitch } from "./vacuum.ts"

// One step of plant time in seconds (spec: 0.1 s)
export const STEP_SECONDS = 0.1

// Seconds of plant time per real second; 0 is paused
export const PLAYBACK_SPEEDS = [0, 1, 10, 60, 300] as const

export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]

export type Command =
  | { readonly type: "setSpeed"; readonly speed: PlaybackSpeed }
  // Without a history, or iodine and xenon of its own, a preset starts with what belongs to it
  | ({ readonly type: "loadPreset"; readonly preset: PresetId } & Start)
  | { readonly type: "selectRods"; readonly selection: RodSelection }
  // The lever is held until it is released, or until it is pressed again when it latches
  | { readonly type: "moveRods"; readonly direction: Direction }
  | { readonly type: "releaseRods" }
  | { readonly type: "setRodSpeed"; readonly fast: boolean }
  | { readonly type: "setRodLatch"; readonly on: boolean }
  // Stops the rods, latched or not
  | { readonly type: "stopRods" }
  // Pumps are numbered from 0
  | { readonly type: "switchPump"; readonly pump: number; readonly on: boolean }
  | { readonly type: "switchCoolingWaterPump"; readonly pump: number; readonly on: boolean }
  | { readonly type: "switchVacuumPump"; readonly pump: number; readonly position: VacuumSwitch }
  | { readonly type: "switchCondensatePump"; readonly pump: number; readonly on: boolean }
  | { readonly type: "switchHotwellValve"; readonly valve: HotwellValve; readonly position: ValveSwitch }
  | { readonly type: "switchDeaeratorValve"; readonly position: ValveSwitch }
  | { readonly type: "switchDeaeratorHeating"; readonly on: boolean }
  | { readonly type: "switchReheaterSteam"; readonly on: boolean }
  | { readonly type: "switchFeedPump"; readonly pump: number; readonly on: boolean }
  | { readonly type: "switchStartUpFeedPump"; readonly position: StartUpFeedSwitch }
  // kg/s. Held while the knob turns, as for the bypass
  | { readonly type: "setStartUpFeedFlow"; readonly flow: number; readonly held?: boolean }
  | { readonly type: "releaseStartUpFeedKnob" }
  | { readonly type: "setStartUpFeedMode"; readonly mode: StartUpFeedMode }
  // Percent open. Held while the knob turns
  | { readonly type: "setFeedwaterValveOpening"; readonly percent: number; readonly held?: boolean }
  | { readonly type: "releaseFeedwaterKnob" }
  | { readonly type: "setFeedwaterValveMode"; readonly mode: FeedwaterValveMode }
  | { readonly type: "switchLubeOilPump"; readonly position: LubeOilSwitch }
  | { readonly type: "switchJackingOilPump"; readonly on: boolean }
  | { readonly type: "switchTurningGear"; readonly on: boolean }
  | { readonly type: "switchGlandSteam"; readonly open: boolean }
  | { readonly type: "tripTurbine" }
  | { readonly type: "resetTurbine" }
  // rpm the speed control takes the turbine to, or the overspeed test
  | { readonly type: "setTurbineSpeed"; readonly speed: TurbineSetting }
  // rpm the speed trim moves, on top of 3000
  | { readonly type: "trimSpeed"; readonly by: -1 | 1 }
  // The generator breaker. ARM waits for 12 o'clock of the synchroscope
  | { readonly type: "closeBreaker" }
  | { readonly type: "openBreaker" }
  // Percent turbine load. Held while the knob turns, as for the bypass
  | { readonly type: "setLoadSetpoint"; readonly percent: number; readonly held?: boolean }
  // For scenarios only, never on the board: a step of the turbine load down to this percent (ADR 0023)
  | { readonly type: "scenarioLoadDrop"; readonly percent: number }
  | { readonly type: "releaseLoadKnob" }
  // The setpoint becomes the present turbine load
  | { readonly type: "holdLoad" }
  // Percent turbine load each minute
  | { readonly type: "setLoadRate"; readonly rate: LoadRate }
  // The four main steam isolation valves, on one switch
  | { readonly type: "switchIsolationValves"; readonly open: boolean }
  | { readonly type: "switchResidualHeatRemoval"; readonly on: boolean }
  | { readonly type: "switchPressureControl"; readonly on: boolean }
  | { readonly type: "setBypassMode"; readonly mode: BypassMode }
  | { readonly type: "setBypassSignal"; readonly signal: BypassSignal }
  // bar and percent open. Held while a knob turns: the log then waits for the release
  | { readonly type: "setBypassSetpoint"; readonly bar: number; readonly held?: boolean }
  | { readonly type: "setBypassOpening"; readonly percent: number; readonly held?: boolean }
  | { readonly type: "releaseBypassKnob" }
  // Lets the bypass open a quarter on a cold coolant, for a cooldown
  | { readonly type: "switchBypassOverride"; readonly on: boolean }
  | { readonly type: "setSteamReliefMode"; readonly mode: SteamReliefMode }
  // Percent open, in manual. Held while the knob turns, as for the bypass
  | { readonly type: "setSteamReliefOpening"; readonly percent: number; readonly held?: boolean }
  | { readonly type: "releaseSteamReliefKnob" }
  // Litres of boric acid or of pure water
  | { readonly type: "startInjection"; readonly kind: InjectionKind; readonly litres: number }
  | { readonly type: "stopInjection" }
  | { readonly type: "scram" }
  | { readonly type: "resetScram" }
  | { readonly type: "blockScram"; readonly scram: ScramId; readonly on: boolean }
  | { readonly type: "acknowledge" }

export type CommandResult = { readonly ok: true } | { readonly ok: false; readonly reason: string }

export type LogEntry = {
  // Plant time in seconds
  readonly time: number
  readonly kind: "action" | "alarm" | "scram" | "end"
  readonly text: string
}

export type Snapshot = PlantState &
  RodSnapshot &
  PrimaryReadout &
  CoreSnapshot &
  ProtectionSnapshot &
  TurbineOilReadout &
  TurningGearReadout &
  GlandSteamReadout &
  SpeedControlReadout &
  GeneratorReadout & {
    // °C the coolant average should have at this turbine load, and the programme it follows
    readonly referenceTemperature: number
    readonly coolantProgramme: CoolantProgramme
    // MJ of the rotor since the preset was loaded: what it holds more, and what windage and friction took
    readonly rotorEnergy: RotorEnergy
    // For the bands on the oil pressure gauges
    readonly turbineOilZones: readonly TurbineOilZone[]
    readonly exhaustMoistureZones: readonly ExhaustMoistureZone[]
    // The running injection, or null
    readonly injection: Injection | null
    // Why something is blocked or was refused; empty when there is nothing to report
    readonly status: readonly string[]
    // Plant time in seconds since the preset was loaded
    readonly plantTime: number
    readonly speed: PlaybackSpeed
    readonly preset: PresetId
    // Null while the session runs
    readonly end: SessionEnd | null
    readonly log: readonly LogEntry[]
  }

export type Engine = {
  // A refused command changes nothing
  send: (command: Command) => CommandResult
  step: () => void
  speed: () => PlaybackSpeed
  // A complete copy: changing it does not change the engine
  snapshot: () => Snapshot
}

const OK: CommandResult = { ok: true }

const refuse = (reason: string): CommandResult => ({ ok: false, reason })

const SESSION_ENDED = "Refused: the session has ended"

// What still works once the session has ended (ADR 0007)
const AFTER_THE_END: readonly Command["type"][] = ["acknowledge", "loadPreset"]

// A session and every loaded preset start running, not paused (ADR 0008)
const START_SPEED: PlaybackSpeed = 1

export function createEngine(initial: PresetId = "cold-shutdown"): Engine {
  let preset = initial
  let plant = PRESETS[initial]
  const createPrimary = (): ReturnType<typeof createPrimaryLoop> =>
    createPrimaryLoop(
      plant,
      (text) => record("action", text),
      () => control.steamFlow(),
      () => control.tripped(),
    )
  let primary = createPrimary()
  let steps = 0
  let speed: PlaybackSpeed = START_SPEED
  let log: LogEntry[] = []
  let refusal: string | null = null
  let end: SessionEnd | null = null

  // Derived from the step count so repeated addition of 0.1 does not drift
  const plantTime = () => steps * STEP_SECONDS

  const record = (kind: LogEntry["kind"], text: string) => {
    log = [...log, { time: plantTime(), kind, text }]
  }

  // With the turbine on load the grid holds the rotor at its rated speed; else it is on the turning gear or at rest
  const onLoad = () => plant.turbineLoad > 0
  const startSpeed = () => (onLoad() ? RATED_SPEED : plant.turningGear ? GEAR_SPEED : 0)
  const createOil = () => createTurbineOil(plant, (text) => record("action", text), startSpeed())
  let oil = createOil()
  const createGlands = () => createGlandSteam(plant, (text) => record("action", text))
  let glands = createGlands()
  const createShaft = () => createRotor(startSpeed(), onLoad())
  let rotor = createShaft()
  const standingTurbineTrip = () =>
    turbineTripCause({
      rotorSpeed: rotor.speed(),
      condenserPressure: primary.condenserPressure(),
      lubeOilPressure: oil.readout().lubeOilPressure,
      scrammed: protection.scrammed(),
      cooled: primary.cooled(),
      isolationSwitchedOpen: primary.isolationValvesSwitchedOpen(),
    })
  // A turbine trip opens the breaker at the moment of the trip, and scrams at high reactor power
  const createControl = (): ReturnType<typeof createSpeedControl> =>
    createSpeedControl(
      rotor.speed,
      (text) => record("action", text),
      standingTurbineTrip,
      {
        connected: () => generator.closed(),
        tripped: () => {
          generator.trip()
          protection.turbineTripped(readings())
        },
      },
      plant.speedOffset,
    )
  const startTurbine = () => {
    const next = createControl()
    const flow = (plant.turbineLoad / 100) * FULL_LOAD_TURBINE_STEAM
    if (onLoad()) next.startOnLoad(flow, primary.turbineInlet())
    return next
  }
  let control = startTurbine()
  const createBreaker = (): ReturnType<typeof createGenerator> =>
    createGenerator(control, rotor, (text) => record("action", text), plant.turbineLoad)
  let generator = createBreaker()
  const createGear = () =>
    createTurningGear(
      plant,
      rotor,
      () => ({ ...oil.readout(), glandSteam: glands.open() }),
      (text) => record("action", text),
    )
  let gear = createGear()

  const createProtections = () => createProtection(plant.blockedScrams, record, plant.pumps.every(Boolean))
  const createRods = () =>
    createRodDrive(plant.rods, (text) => record("action", text), {
      scrammed: () => protection.scrammed(),
      period: () => core.snapshot().period,
      shortPeriodShown: () => protection.shortPeriod(),
    })
  const createCoolantBoron = () => createBoron(plant.boron, (text) => record("action", text))
  let boron = createCoolantBoron()
  let protection = createProtections()
  let rods = createRods()
  let core = createCore(plant)

  // The status shows why a command was refused, until a later command that goes through here is accepted.
  // releaseRods and stopRods leave it, so the operator can still read it after letting go of the lever.
  // setSpeed leaves it too, and its own refusal is not shown: playback speed is the simulator's, not the plant's
  const noted = (result: CommandResult): CommandResult => {
    refusal = result.ok ? null : result.reason
    return result
  }

  const setSpeed = (next: PlaybackSpeed): CommandResult => {
    if (!PLAYBACK_SPEEDS.includes(next)) return refuse(`No playback speed ${next}`)
    if (next === speed) return OK
    speed = next
    return OK
  }

  const loadPreset = (next: PresetId, start: Start): CommandResult => {
    if (!Object.keys(PRESETS).includes(next)) return refuse(`No preset ${next}`)
    preset = next
    plant = presetState(next, start)
    primary = createPrimary()
    steps = 0
    speed = START_SPEED
    log = []
    refusal = null
    end = null
    protection = createProtections()
    rods = createRods()
    core = createCore(plant)
    boron = createCoolantBoron()
    oil = createOil()
    glands = createGlands()
    rotor = createShaft()
    control = startTurbine()
    generator = createBreaker()
    gear = createGear()
    record("action", `Loaded preset: ${PRESET_NAMES[next]}`)
    if (plant.history) {
      const { power, hours } = plant.history
      record("action", `Power history: ${power} % power, scram ${hours} h ago`)
    }
    tripAtStart()
    return OK
  }

  // What the rod drive reads of the plant, as it is by now
  const rodConditions = () => ({ coolantAverage: primary.coolant() })

  const coreConditions = (): Omit<Conditions, "xenon"> => ({
    rods: rods.positions(),
    coolantAverage: primary.coolant(),
    fuel: primary.fuel(),
    boron: boron.concentration(),
  })

  const circulation = () => ({ pumps: primary.runningPumps(), residualHeatRemoval: primary.inService() })

  const readings = (): Readings => ({
    ...core.snapshot(),
    coolantAverage: primary.coolant(),
    pressure: primary.pressure(),
    flow: primary.flow(),
    deltaT: primary.deltaT(),
    marginToBoiling: primary.marginToBoiling(),
    pressurizerValveOpen: primary.pressurizerValveOpen(),
    steamReliefValveOpen: primary.steamValves().steamReliefValveOpening > 0,
    steamSafetyValveOpen: primary.steamValves().steamSafetyValvesOpen > 0,
    ...primary.bypass(),
    steamPressure: primary.steamPressure(),
    condenserPressure: primary.condenserPressure(),
    ...primary.condensate(),
    steamGeneratorLevel: primary.steamGeneratorLevel(),
    deaeratorLevel: primary.deaeratorLevel(),
    ...primary.steamGeneratorFlows(),
    feedPumpsTripped: primary.feedPumpsTripped(),
    bypassWarmEnough: primary.bypassWarmEnough(),
    coldShutdownMargin: coldShutdownMargin(boron.concentration()),
    rodsIn: rods.allIn(),
    residualHeatRemoval: primary.inService(),
    allPumpsRunning: primary.runningPumps() === PUMP_COUNT,
    lubeOilPressure: oil.readout().lubeOilPressure,
    rotorSpeed: rotor.speed(),
    turningGearTripped: gear.tripped(),
    exhaustMoisture: primary.exhaustMoisture(),
    glandSealLost: glands.lost(primary.steamPressureBehindIsolation()),
    turbineTrip: control.protectionTrip(),
    breakerClosed: generator.closed(),
    referenceTemperature: referenceTemperature(generator.turbineLoad()),
  })

  const tripAtStart = () => {
    if (plant.trippedBy !== undefined) protection.startTripped(plant.trippedBy, readings())
  }

  // Playback drops to 1× on a scram or a new alarm (ADR 0008)
  const protect = () => {
    control.protect()
    if (protection.update(readings(), rods.pullingOut()) && speed > 1) setSpeed(1)
    if (protection.scrammed()) rods.takeLever()
  }

  // Freezes the plant once a limit is reached
  const endPastLimit = () => {
    const reached = reachedLimit({
      coolantOutlet: primary.outlet(),
      marginToBoiling: primary.marginToBoiling(),
      fuel: primary.fuel(),
      pressure: primary.pressure(),
      steamGeneratorWater: primary.steamGeneratorWater(),
    })
    if (reached === null) return
    end = { ...reached, time: plantTime() }
    const value = formatLimitValue(reached.limit, reached.value)
    record("end", `Session ended: ${SESSION_LIMITS[reached.limit].name}, ${value}`)
  }

  // A command the protections have to see at once
  const watched = (result: CommandResult): CommandResult => {
    protect()
    return noted(result)
  }

  // The protections see each of these at once, as their order counts also while paused; alarms still come with a step
  const ordered = (result: CommandResult): CommandResult => {
    protection.followRhr(readings())
    return noted(result)
  }

  // A switch that can trip the turbine: it trips at once, also while paused; the alarm comes with a step
  const trips = (result: CommandResult): CommandResult => {
    control.protect()
    return noted(result)
  }

  // Passes on what the equipment answered; only a change of state is logged
  const switched = (reason: string | null, changed: boolean, text: string): CommandResult => {
    if (reason !== null) return refuse(reason)
    if (changed) record("action", text)
    return OK
  }

  const switchPump = (pump: number, on: boolean): CommandResult => {
    const changed = primary.running(pump) !== on
    const reason = primary.switchPump(pump, on)
    return switched(reason, changed, `${on ? "Started" : "Stopped"} reactor coolant pump ${pump + 1}`)
  }

  const switchCoolingWaterPump = (pump: number, on: boolean): CommandResult => {
    const changed = primary.coolingWaterPumpRunning(pump) !== on
    const reason = primary.switchCoolingWaterPump(pump, on)
    return switched(reason, changed, `${on ? "Started" : "Stopped"} cooling water pump ${pump + 1}`)
  }

  const switchVacuumPump = (pump: number, position: VacuumSwitch): CommandResult => {
    const changed = primary.vacuumSwitch(pump) !== position
    const reason = primary.switchVacuumPump(pump, position)
    return switched(reason, changed, `Vacuum pump ${pump + 1} switched to ${position.toUpperCase()}`)
  }

  const switchCondensatePump = (pump: number, on: boolean): CommandResult => {
    const changed = primary.condensatePumpRunning(pump) !== on
    const reason = primary.switchCondensatePump(pump, on)
    return switched(reason, changed, `${on ? "Started" : "Stopped"} condensate pump ${pump + 1}`)
  }

  const switchFeedPump = (pump: number, on: boolean): CommandResult => {
    const changed = primary.feedPumpRunning(pump) !== on
    const reason = primary.switchFeedPump(pump, on)
    return switched(reason, changed, `${on ? "Started" : "Stopped"} feed pump ${pump + 1}`)
  }

  const switchStartUpFeedPump = (position: StartUpFeedSwitch): CommandResult => {
    const changed = primary.startUpFeedSwitch() !== position
    const reason = primary.switchStartUpFeedPump(position)
    return switched(reason, changed, `Start-up feed pump switched to ${position.toUpperCase()}`)
  }

  const switchHotwellValve = (valve: HotwellValve, position: ValveSwitch): CommandResult => {
    const changed = primary.hotwellValveSwitch(valve) !== position
    primary.switchHotwellValve(valve, position)
    const name = valve === "makeup" ? "Makeup" : "Reject"
    return switched(null, changed, `${name} valve switched to ${position.toUpperCase()}`)
  }

  const switchDeaeratorValve = (position: ValveSwitch): CommandResult => {
    const changed = primary.deaeratorValveSwitch() !== position
    primary.switchDeaeratorValve(position)
    return switched(null, changed, `Deaerator valve switched to ${position.toUpperCase()}`)
  }

  const switchDeaeratorHeating = (on: boolean): CommandResult => {
    const changed = primary.deaeratorHeatingOn() !== on
    primary.switchDeaeratorHeating(on)
    return switched(null, changed, `Deaerator heating switched ${on ? "on" : "off"}`)
  }

  const switchReheaterSteam = (on: boolean): CommandResult => {
    const changed = primary.reheaterSteamOn() !== on
    primary.switchReheaterSteam(on)
    return switched(null, changed, `Reheater steam switched ${on ? "on" : "off"}`)
  }

  const switchResidualHeatRemoval = (on: boolean): CommandResult => {
    const changed = primary.inService() !== on
    const reason = primary.switchResidualHeatRemoval(on)
    return switched(reason, changed, `Residual heat removal ${on ? "on" : "off"}`)
  }

  const switchPressureControl = (on: boolean): CommandResult => {
    const changed = primary.controlling() !== on
    primary.switchPressureControl(on)
    return switched(null, changed, `Pressure control ${on ? "on" : "off"}`)
  }

  const switchIsolationValves = (open: boolean): CommandResult => {
    primary.switchIsolationValves(open)
    return OK
  }

  // Each group of commands answers its own and leaves the others, as undefined, to the next
  const sessionCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "setSpeed":
        return setSpeed(command.speed)
      case "loadPreset":
        return loadPreset(command.preset, command)
      default:
        return undefined
    }
  }

  const leverCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "moveRods":
        return watched(rods.move(command.direction, rodConditions()))
      case "releaseRods":
      case "stopRods": {
        const result = command.type === "stopRods" ? rods.stop() : rods.release()
        protect()
        return result
      }
      default:
        return undefined
    }
  }

  const rodCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "selectRods":
        return watched(rods.select(command.selection))
      case "setRodSpeed":
        return noted(rods.setFast(command.fast))
      case "setRodLatch":
        return watched(rods.setLatching(command.on))
      default:
        return undefined
    }
  }

  const protectionCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "scram":
        return watched(protection.manualScram())
      case "resetScram":
        return watched(protection.reset(rods.allIn(), readings()))
      case "blockScram":
        return watched(protection.block(command.scram, command.on, readings()))
      case "acknowledge":
        return noted(protection.acknowledge())
      default:
        return undefined
    }
  }

  const equipmentCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "switchPump":
        return ordered(switchPump(command.pump, command.on))
      case "switchCoolingWaterPump":
        return trips(switchCoolingWaterPump(command.pump, command.on))
      case "switchVacuumPump":
        return noted(switchVacuumPump(command.pump, command.position))
      case "switchResidualHeatRemoval":
        return ordered(switchResidualHeatRemoval(command.on))
      case "switchPressureControl":
        return noted(switchPressureControl(command.on))
      default:
        return undefined
    }
  }

  // What moves the water of the secondary side
  const waterCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "switchCondensatePump":
        return noted(switchCondensatePump(command.pump, command.on))
      case "switchHotwellValve":
        return noted(switchHotwellValve(command.valve, command.position))
      case "switchDeaeratorValve":
        return noted(switchDeaeratorValve(command.position))
      case "switchDeaeratorHeating":
        return noted(switchDeaeratorHeating(command.on))
      default:
        return undefined
    }
  }

  // Answers a command of the plant that gives a refusal reason, or null when accepted
  const answer = (reason: string | null) => noted(reason === null ? OK : refuse(reason))

  const startUpFeedCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "switchStartUpFeedPump":
        return noted(switchStartUpFeedPump(command.position))
      case "setStartUpFeedFlow":
        return answer(primary.setStartUpFeedFlow(command.flow, command.held))
      case "releaseStartUpFeedKnob":
        primary.releaseStartUpFeedKnob()
        return OK
      case "setStartUpFeedMode":
        return answer(primary.switchStartUpFeedMode(command.mode))
      default:
        return undefined
    }
  }

  // The feed pumps and the feedwater valve
  const feedCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "switchFeedPump":
        return noted(switchFeedPump(command.pump, command.on))
      case "setFeedwaterValveOpening":
        return answer(primary.setFeedwaterValveOpening(command.percent, command.held))
      case "releaseFeedwaterKnob":
        primary.releaseFeedwaterKnob()
        return OK
      case "setFeedwaterValveMode":
        primary.switchFeedwaterValveMode(command.mode)
        return noted(OK)
      default:
        return undefined
    }
  }

  const boronCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "startInjection": {
        const reason = boron.start(command.kind, command.litres, circulation())
        return noted(reason === null ? OK : refuse(reason))
      }
      case "stopInjection":
        boron.stop()
        return noted(OK)
      default:
        return undefined
    }
  }

  const bypassCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "setBypassMode":
        primary.switchBypassMode(command.mode)
        return noted(OK)
      case "setBypassSignal":
        primary.switchBypassSignal(command.signal)
        return noted(OK)
      case "setBypassSetpoint":
        return answer(primary.setBypassSetpoint(command.bar, command.held))
      case "setBypassOpening":
        return answer(primary.setBypassOpening(command.percent, command.held))
      case "switchBypassOverride":
        primary.switchBypassOverride(command.on)
        return noted(OK)
      // Like letting go of the rod lever, it leaves the status, so that a refusal can still be read
      case "releaseBypassKnob":
        primary.releaseBypassKnob()
        return OK
      default:
        return undefined
    }
  }

  const steamReliefCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "setSteamReliefMode":
        primary.switchSteamReliefMode(command.mode)
        return noted(OK)
      case "setSteamReliefOpening": {
        const reason = primary.setSteamReliefOpening(command.percent, command.held)
        return noted(reason === null ? OK : refuse(reason))
      }
      case "releaseSteamReliefKnob":
        primary.releaseSteamReliefKnob()
        return OK
      default:
        return undefined
    }
  }

  const glandNeeds = () => ({
    rotorSpeed: rotor.speed(),
    condensatePumpRunning: primary.readout().condensatePumps.includes(true),
  })

  // What the turbine needs before it can roll
  const turbineCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "switchLubeOilPump":
        return answer(oil.switchLubeOilPump(command.position))
      case "switchJackingOilPump":
        return answer(oil.switchJackingOilPump(command.on))
      case "switchTurningGear":
        return answer(gear.switch(command.on))
      case "switchIsolationValves":
        return trips(switchIsolationValves(command.open))
      case "switchGlandSteam":
        return answer(glands.switch(command.open, glandNeeds()))
      default:
        return undefined
    }
  }

  const reheaterCommand = (command: Command): CommandResult | undefined =>
    command.type === "switchReheaterSteam" ? switchReheaterSteam(command.on) : undefined

  const speedCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      // At once, as it can scram
      case "tripTurbine":
        control.trip()
        return watched(OK)
      // At once, so that the alarm of the trip before ends and a new trip raises it again
      case "resetTurbine": {
        const reason = control.reset()
        if (reason === null) generator.noted(null)
        return watched(reason === null ? OK : refuse(reason))
      }
      case "setTurbineSpeed": {
        const reason = control.choose(command.speed)
        if (reason === null) generator.noted(null)
        return answer(reason)
      }
      case "trimSpeed":
        return answer(generator.noted(control.trim(command.by)))
      default:
        return undefined
    }
  }

  const generatorCommand = (command: Command): CommandResult | undefined => {
    switch (command.type) {
      case "closeBreaker":
        return answer(generator.close())
      case "openBreaker":
        return answer(generator.open())
      case "setLoadSetpoint":
        return answer(generator.setSetpoint(command.percent, command.held))
      // As for the other knobs, it leaves the status
      case "releaseLoadKnob":
        generator.release()
        return OK
      case "holdLoad":
        generator.hold()
        return noted(OK)
      case "setLoadRate":
        return answer(generator.setRate(command.rate))
      default:
        return undefined
    }
  }

  const scenarioCommand = (command: Command): CommandResult | undefined =>
    command.type === "scenarioLoadDrop" ? answer(generator.scenarioLoadDrop(command.percent)) : undefined

  // Asked in this order; the first answer wins
  const commandGroups = [
    sessionCommand,
    leverCommand,
    rodCommand,
    protectionCommand,
    equipmentCommand,
    waterCommand,
    startUpFeedCommand,
    feedCommand,
    boronCommand,
    bypassCommand,
    steamReliefCommand,
    turbineCommand,
    reheaterCommand,
    speedCommand,
    generatorCommand,
    scenarioCommand,
  ]

  const perform = (command: Command): CommandResult => {
    for (const group of commandGroups) {
      const result = group(command)
      if (result !== undefined) return result
    }
    return refuse("Unknown command")
  }

  tripAtStart()

  return {
    send: (command) =>
      end !== null && !AFTER_THE_END.includes(command.type) ? noted(refuse(SESSION_ENDED)) : perform(command),
    step: () => {
      if (end !== null) return
      steps += 1
      rods.step(rodConditions())
      const sealed = glands.sealed(primary.steamPressureBehindIsolation())
      primary.step(STEP_SECONDS, core.heat(), sealed, (inlet) =>
        control.step(STEP_SECONDS, inlet, generator.step(STEP_SECONDS)),
      )
      // The status says why an injection stopped by itself
      refusal = boron.step(STEP_SECONDS, primary.coolantMass(), circulation()) ?? refusal
      core.step(coreConditions(), STEP_SECONDS)
      oil.step(STEP_SECONDS, rotor.speed())
      gear.protect()
      gear.step(STEP_SECONDS, control.power())
      // With the speed of the rotor after this step; the status says why ARM was cancelled
      refusal = generator.synchronise(STEP_SECONDS) ?? refusal
      glands.protect(rotor.speed())
      protect()
      endPastLimit()
    },
    speed: () => speed,
    snapshot: () => {
      const status = rods.status(rodConditions(), refusal, primary.bypassBlocks())
      const own = {
        status,
        plantTime: plantTime(),
        speed,
        preset,
        history: plant.history,
        speedOffset: plant.speedOffset,
        end,
      }
      const equipment = { ...primary.readout(), ...rods.snapshot(), ...core.snapshot() }
      const boronNow = { boron: boron.concentration(), injection: boron.injection() }
      // Every field has a live source: nothing comes from the preset, so the compiler reports one that has none
      const state = structuredClone({
        ...equipment,
        ...boronNow,
        ...oil.readout(),
        ...gear.readout(),
        ...control.readout(),
        ...generator.readout(control.power()),
        rotorEnergy: rotor.energy(),
        referenceTemperature: referenceTemperature(generator.turbineLoad()),
        coolantProgramme: COOLANT_PROGRAMME,
        ...glands.readout(primary.steamPressureBehindIsolation()),
        turbineOilZones: TURBINE_OIL_ZONES,
        exhaustMoistureZones: EXHAUST_MOISTURE_ZONES,
        ...protection.snapshot(readings()),
        ...own,
      })
      // The log grows with the session and its entries are flat: copying them one by one is far quicker
      return { ...state, log: log.map((entry) => ({ ...entry })) }
    },
  }
}

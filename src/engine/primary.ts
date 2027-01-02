/**
 * The primary loop as the engine uses it: the pumps, residual heat removal and pressure control the operator switches,
 * the loop they drive, its pressurizer, the steam generator with its bypass, relief and safety valves, the main steam isolation valves, the turbine behind them, the condenser behind the bypass and the turbine, the hotwell with its tank and condensate pumps, the deaerator, the feed pumps, the feedwater valve and the start-up feed pump, level control of the steam generators, the trips of the feed pumps, the reheater between the sections of the turbine, the low and high pressure heaters on the steam of the turbine, the energy totals of the plant and those of the secondary side. Commands answer with a refusal reason, or null when
 * accepted.
 */
import { turbineLoadOf } from "./generator.ts"
import { referenceTemperature } from "./reference.ts"
import { BYPASS_RATED_FLOW, BYPASS_SETPOINT, bypassFlow, createBypass } from "./bypass.ts"
import type { BypassMode, BypassSignal, CondenserCause } from "./bypass.ts"
import { createCondensatePumps } from "./condensatePumps.ts"
import type { CondensatePumpsReadout } from "./condensatePumps.ts"
import { createCondenser, SEA_TEMPERATURE } from "./condenser.ts"
import type { CondenserReadout } from "./condenser.ts"
import { FULL_POWER_MW } from "./core/core.ts"
import { longRunLevel } from "./core/decayHeat.ts"
import { createDeaerator, OUTSIDE_TEMPERATURE, warming } from "./deaerator.ts"
import type { DeaeratorReadout } from "./deaerator.ts"
import { createHeater, FULL_LOAD_STEAM, steamFlowFor, tabledFeedwaterEnthalpy } from "./feedwater.ts"
import {
  bled,
  fromReheaterDrain,
  heaterDrains,
  heaterTarget,
  highPressureDuty,
  MOST_BLEED,
  turbineAt,
} from "./extraction.ts"
import type { TurbineOut } from "./extraction.ts"
import { secondaryOnLoad } from "./onLoad.ts"
import type { OnLoad } from "./onLoad.ts"
import { createFeedPumps } from "./feedPumps.ts"
import { createFeedTrips } from "./feedTrips.ts"
import { createReheater } from "./reheater.ts"
import type { FeedPumpsReadout } from "./feedPumps.ts"
import { createFeedwaterValve, FEEDWATER_VALVE_FLOW } from "./feedwaterValve.ts"
import type { FeedwaterValveMode, FeedwaterValveReadout } from "./feedwaterValve.ts"
import { CONDENSATE_DENSITY, createHotwell, TANK_TEMPERATURE, WATER_HEAT } from "./hotwell.ts"
import { createIsolationValves } from "./isolationValves.ts"
import type { IsolationValvesReadout } from "./isolationValves.ts"
import type { HotwellReadout, HotwellValve, ValveSwitch } from "./hotwell.ts"
import { createLevelControl } from "./levelControl.ts"
import {
  coolantAverage,
  flowTarget,
  LOOP_VOLUME,
  loopAtRest,
  loopCapacity,
  PUMP_COUNT,
  PUMP_HEAT_MW,
  stepLoop,
} from "./loop.ts"
import type { Heat, LoopState } from "./loop.ts"
import type { PlantState } from "./presets.ts"
import { pressureSetpoint } from "./pressureControl.ts"
import { createPressurizer } from "./pressurizer.ts"
import type { PressurizerReadout } from "./pressurizer.ts"
import type { VacuumSwitch } from "./vacuum.ts"
import { atPressure, atTemperature } from "./saturation.ts"
import { HIGH_PRESSURE_EXTRACTION, LOW_PRESSURE_EXTRACTION, NO_BLEED } from "./turbine.ts"
import type { Bleed, Stream } from "./turbine.ts"
import { createStartUpFeedPump, START_UP_FEED_MOST } from "./startUpFeedPump.ts"
import type { StartUpFeedMode, StartUpFeedReadout, StartUpFeedSwitch } from "./startUpFeedPump.ts"
import { createSteamGenerator, steamGeneratorConductance } from "./steamGenerator.ts"
import type { SteamGeneratorReadout } from "./steamGenerator.ts"
import {
  beyond,
  bypassHeatZones,
  CONDENSATE_ZONES,
  CONDENSER_PRESSURE_ZONES,
  STEAM_GENERATOR_ZONES,
} from "./protection/limits.ts"
import type {
  BypassHeatZone,
  CondensateZone,
  CondenserPressureZone,
  SteamGeneratorZone,
} from "./protection/limits.ts"
import { NO_TURBINE_STEAM } from "./speedControl.ts"
import type { TurbineInlet, TurbineSteam } from "./speedControl.ts"
import { createSteamValves } from "./steamValves.ts"
import type { SteamReliefMode, SteamValvesReadout } from "./steamValves.ts"
import { residualHeatRemovalBlock, residualHeatRemovalPower } from "./rhr.ts"

// bar
const PUMP_MIN_PRESSURE = 25
// So that rounding in the pressurizer does not refuse a start at the minimum itself
const ROUNDING = 1e-6

export type PrimaryReadout = Pick<
  PlantState,
  "coolantAverage" | "hotLeg" | "coldLeg" | "fuel" | "pumps" | "residualHeatRemoval" | "energy"
> &
  PressurizerReadout &
  SteamGeneratorReadout &
  BypassReadout &
  CondenserReadout &
  HotwellReadout &
  CondensatePumpsReadout &
  DeaeratorReadout &
  FeedPumpsReadout &
  FeedwaterValveReadout &
  StartUpFeedReadout &
  SteamValvesReadout &
  IsolationValvesReadout &
  Pick<PlantState, "pressureControl"> & {
    // MW of heat from outside at the last step: that of the deaerator
    readonly feedwaterHeating: number
    // °C of the condensate that leaves the low pressure heater
    readonly lowPressureHeaterTemperature: number
    // kg/s out of the turbine at the last step
    readonly turbineStreams: TurbineStreams
    // Where the switch "Reheater steam" is
    readonly reheaterSteam: boolean
    // kg/s of main steam the reheater took at the last step
    readonly reheaterFlow: number
    // °C behind the separator and at the low pressure turbine inlet, and percent of water in its exhaust; null without turbine steam
    readonly separatorOutletTemperature: number | null
    readonly lowPressureInletTemperature: number | null
    readonly exhaustMoisture: number | null
    // kg/s the start-up feed pump gave at the last step
    readonly startUpFeedFlow: number
    // The cause while the warning of the pump trips stands, otherwise null
    readonly feedPumpsTripped: string | null
    // °C of the water that leaves the high pressure heater
    readonly feedwaterTemperature: number
    readonly secondaryEnergy: SecondaryEnergy
    readonly condenserPressureZones: readonly CondenserPressureZone[]
    readonly condensateZones: readonly CondensateZone[]
    readonly steamGeneratorZones: readonly SteamGeneratorZone[]
    // bar
    readonly pressureSetpoint: number
    // Coolant flow in percent of full flow
    readonly flow: number
    // K the hot leg is above the cold leg
    readonly deltaT: number
    // K the coolant leaving the core is below the boiling temperature at the primary pressure
    readonly marginToBoiling: number
    readonly residualHeatRemovalBlocked: boolean
    // MW at the last step
    readonly heat: Heat
  }

// kg/s out of the turbine: together what went in
export type TurbineStreams = {
  readonly highPressureHeater: number
  readonly deaerator: number
  readonly separatorDrain: number
  readonly lowPressureHeater: number
  readonly lowPressureDrain: number
  readonly exhaust: number
}

const NO_STREAMS: TurbineStreams = {
  highPressureHeater: 0,
  deaerator: 0,
  separatorDrain: 0,
  lowPressureHeater: 0,
  lowPressureDrain: 0,
  exhaust: 0,
}

// MJ of the secondary side since the preset was loaded. In: from the primary loop, from the heating of the deaerator from outside, from the feed pumps, with
// the makeup water and with the water of the start-up feed pump. Out: as work to the shaft of the turbine, to the cooling water, with the reject water, with the steam to the atmosphere and, not taken,
// with the steam that reaches a condenser without cooling water, while the bypass shuts. Stored: in the steam
// generators, the hotwell and the deaerator
export type SecondaryEnergy = {
  readonly primary: number
  readonly feedwaterHeating: number
  // What the water is given by being pumped up to the steam generators
  readonly feedPumps: number
  readonly makeup: number
  readonly startUpFeed: number
  readonly turbine: number
  readonly coolingWater: number
  readonly reject: number
  readonly atmosphere: number
  readonly uncooled: number
  readonly stored: number
}

const NO_SECONDARY_ENERGY: SecondaryEnergy = {
  primary: 0,
  feedwaterHeating: 0,
  feedPumps: 0,
  makeup: 0,
  startUpFeed: 0,
  turbine: 0,
  coolingWater: 0,
  reject: 0,
  atmosphere: 0,
  uncooled: 0,
  stored: 0,
}

export type BypassReadout = {
  // Percent open
  readonly bypassOpening: number
  readonly bypassMode: BypassMode
  // What automatic works on
  readonly bypassSignal: BypassSignal
  // bar
  readonly bypassSetpoint: number
  // Percent open asked for by hand; null in automatic
  readonly bypassDemand: number | null
  readonly bypassOverride: boolean
  // Percent: the most the valve may open now; 0 shut off, 25 with the override on a cold coolant
  readonly bypassMaxOpening: number
  // Whether the condenser shut-off is one of the reasons it is shut
  readonly condenserShutOff: boolean
  // Which of the condenser's two causes to name; null while it does not apply
  readonly condenserShutOffCause: CondenserCause | null
  // Percent of full power: the heat to the steam generators, the most the bypass takes at this pressure, and the
  // room between them
  readonly steamGeneratorHeat: number
  readonly bypassLimit: number
  readonly bypassRoom: number
  // Percent of full power: the heat that the steam of the turbine takes, which the bypass does not have to
  readonly turbineHeat: number
  // From where the heat is near that limit, for the band on its scale
  readonly bypassHeatZones: readonly BypassHeatZone[]
}

export const BYPASS_BLOCK = "BYPASS SHUT OFF: COOLANT COLD"
// The condenser is named before the cold coolant, as the operator can act on it
export const CONDENSER_BLOCKS: Readonly<Record<CondenserCause, string>> = {
  "cooling water": "BYPASS SHUT OFF: CONDENSER NOT COOLED",
  vacuum: "BYPASS SHUT OFF: NO VACUUM",
}

const NO_HEAT: Heat = { core: 0, pumps: 0, residualHeatRemoval: 0, steamGenerator: 0 }

// kg of coolant in the loop; its change is what surges into or out of the pressurizer
const loopMass = (coolant: number) => LOOP_VOLUME * atTemperature(coolant).waterDensity

const flowsOf = (out: TurbineOut): TurbineStreams => ({
  highPressureHeater: out.highPressureHeater.flow,
  deaerator: out.deaerator.flow,
  separatorDrain: out.separatorDrain.flow,
  lowPressureHeater: out.lowPressureHeater.flow,
  lowPressureDrain: out.lowPressureDrain.flow,
  exhaust: out.exhaust.flow,
})

// Pumps are numbered from 0
function isPump(pump: number): boolean {
  return Number.isInteger(pump) && pump >= 0 && pump < PUMP_COUNT
}

// MW the core gives at rest. After a scram the decay heat is all it gives; else the preset has been at the level that
// left its decay heat
const coreAtRest = (start: PlantState) => {
  return (start.history ? start.decayHeat / 100 : longRunLevel(start.decayHeat / 100)) * FULL_POWER_MW
}

// kg/s the path that runs gives at rest: the small pump all that is wanted, else the valve where a feed pump runs
const feedAtRest = (start: PlantState, wanted: number) => {
  if (start.turbineLoad > 0) return { bySmallPump: 0, byValve: wanted }
  if (start.startUpFeedSwitch === "on") return { bySmallPump: wanted, byValve: 0 }
  const byValve = start.feedPumps.includes(true) ? Math.min(wanted, FULL_LOAD_STEAM) : 0
  return { bySmallPump: 0, byValve }
}

// The secondary side with the turbine on load at the start, or null with the turbine at rest
const onLoadAtStart = (start: PlantState): OnLoad | null =>
  start.turbineLoad > 0
    ? secondaryOnLoad(start.turbineLoad, start.coolantAverage, start.vacuumSwitches)
    : null

// °C at which the steam generator boils at rest: on load where the turbine takes the heat, else no warmer than the
// bypass holds it
const boilingAtStart = (start: PlantState, loaded: OnLoad | null) =>
  loaded
    ? atPressure(loaded.pressure).temperature
    : Math.min(start.coolantAverage, atPressure(BYPASS_SETPOINT).temperature)

// What the turbine gives and is asked for at the start; nothing at rest
const turbineSideAtStart = (loaded: OnLoad | null) =>
  loaded
    ? {
        bleed: loaded.bleed,
        streams: flowsOf(loaded.out),
        reheaterFlow: loaded.out.reheater.flow,
        separatorOutlet: loaded.out.separatorOutlet,
        lowPressureInlet: loaded.out.lowPressureInlet,
        exhaustMoisture: loaded.out.exhaustMoisture,
        highPressureWanted: loaded.highPressureWanted,
      }
    : {
        bleed: NO_BLEED,
        streams: NO_STREAMS,
        reheaterFlow: 0,
        separatorOutlet: null,
        lowPressureInlet: null,
        exhaustMoisture: null,
        highPressureWanted: 0,
      }

// The deaerator and the two heaters at the start. At rest a heated deaerator is at the temperature that the heating from
// outside holds, and an unheated one as warm as the condensate that comes into it
function deaeratorAndHeaters(start: PlantState, loaded: OnLoad | null, condenser: number, hotwell: number) {
  const heating = start.deaeratorHeating
  if (loaded) {
    const flows = { flow: loaded.inflow, turbine: loaded.turbineFlow }
    return {
      deaerator: createDeaerator(loaded.deaerator, { heating, ...flows }),
      highPressureHeater: createHeater(loaded.feedTemperature),
      lowPressureHeater: createHeater(loaded.lowPressureTemperature),
    }
  }
  const temperature = heating ? OUTSIDE_TEMPERATURE : condenser
  return {
    deaerator: createDeaerator(temperature, { heating }),
    highPressureHeater: createHeater(temperature),
    lowPressureHeater: createHeater(hotwell),
  }
}

// Takes where the plant starts, where to log, and the kg/s through the turbine and whether it is tripped, as they are by now
export function createPrimaryLoop(
  start: PlantState,
  record?: (text: string) => void,
  turbineFlow: () => number = () => 0,
  turbineTripped: () => boolean = () => true,
) {
  const pumps = [...start.pumps]
  const running = () => pumps.filter(Boolean).length
  let residualHeatRemoval = start.residualHeatRemoval
  const smallPumpFeeds = start.startUpFeedSwitch === "on"
  // At rest the steam generator is as warm as the coolant, or held at the bypass setpoint with the heat arriving
  const fromCore = coreAtRest(start)
  const held = atPressure(BYPASS_SETPOINT)
  const loaded = onLoadAtStart(start)
  const boiling = boilingAtStart(start, loaded)
  const atStart = steamGeneratorConductance(flowTarget(running())) * (start.coolantAverage - boiling)
  // A heated deaerator starts at the temperature that the heating from outside holds
  const heatedTo = start.deaeratorHeating ? OUTSIDE_TEMPERATURE : null
  // kJ/kg of the water of the start-up feed pump
  const startUpEnthalpy = WATER_HEAT * TANK_TEMPERATURE
  // Where the setpoint is reached, the bypass stands open enough to take what arrives, as far as it can
  const onBypass = () =>
    smallPumpFeeds
      ? (atStart * 1000) / (held.steamEnthalpy - startUpEnthalpy)
      : steamFlowFor(atStart, held.steamEnthalpy, heatedTo ?? SEA_TEMPERATURE)
  const wanted = loaded ? loaded.steam : onBypass()
  const needed = !loaded && boiling < start.coolantAverage ? wanted / BYPASS_RATED_FLOW : 0
  const bypass = createBypass(needed, record, loaded ? "temperature" : "pressure")
  bypass.sense(start.coolantAverage)
  const isolationValves = createIsolationValves(start.isolationValves, record)
  // kg/s through the bypass: the isolation valves before it pass their part
  const bypassSteam = (pressure: number) => isolationValves.opening() * bypassFlow(bypass.opening(), pressure)
  const leaving = loaded ? loaded.steam : bypassSteam(atTemperature(boiling).pressure)
  const steamGenerator = createSteamGenerator(boiling, leaving, smallPumpFeeds, start.steamGeneratorLevel)
  // The bypass valve takes no heat out of the steam; what comes from the turbine is mixed with it
  const toCondenser = (pressure: number, fromTurbine: readonly Stream[] = []) => {
    const bypassed = bypassSteam(pressure)
    const { steamEnthalpy } = atPressure(pressure)
    const flow = fromTurbine.reduce((sum, stream) => sum + stream.flow, bypassed)
    if (flow === bypassed) return { flow, enthalpy: steamEnthalpy }
    const power = fromTurbine.reduce(
      (sum, stream) => sum + stream.flow * stream.enthalpy,
      bypassed * steamEnthalpy,
    )
    return { flow, enthalpy: power / flow }
  }
  const arriving = loaded ? loaded.condensate : toCondenser(atTemperature(boiling).pressure)
  const condenser = createCondenser(start.coolingWaterPumps, arriving, {
    switches: start.vacuumSwitches,
    record,
  })
  const senseCondenser = () => bypass.senseCondenser(condenser.cooled(), condenser.pressure())
  senseCondenser()
  // The water at rest is as warm as what condenses
  const hotwell = createHotwell(condenser.temperature(), { tank: start.tankContent * CONDENSATE_DENSITY })
  const condensatePumps = createCondensatePumps(start.condensatePumps)
  // Unheated it starts as warm as the condensate that comes into it
  const { deaerator, highPressureHeater, lowPressureHeater } = deaeratorAndHeaters(
    start,
    loaded,
    condenser.temperature(),
    hotwell.temperature(),
  )
  const feedPumps = createFeedPumps(start.feedPumps)
  // At rest the path that runs gives the steam that the heat arriving makes, off the steps of its knob, so that the flows
  // are in balance. That is what leaves, but at full load, where the bypass alone cannot take it: there the valve gives the
  // steam of full load, which is what the condensate pumps of that preset pass
  const { bySmallPump, byValve } = feedAtRest(start, wanted)
  const startUpFeedPump = createStartUpFeedPump(start.startUpFeedSwitch, record, bySmallPump)
  const feedwaterValve = createFeedwaterValve((byValve / FEEDWATER_VALVE_FLOW) * 100, record)
  let startUpFeedFlow = bySmallPump
  const { steamGeneratorLevel, programmedLevel } = steamGenerator.readout()
  const levelControl = createLevelControl(steamGeneratorLevel, programmedLevel)
  const steamValves = createSteamValves(record)
  const feedTrips = createFeedTrips()
  let loop: LoopState = loopAtRest(
    start.coolantAverage,
    start.fuel,
    running(),
    atStart,
    start.pressure,
    fromCore,
  )
  let energy = { ...start.energy }
  const secondaryHeat = () =>
    steamGenerator.heat() +
    hotwell.heat() +
    deaerator.heat() +
    highPressureHeater.heat() +
    lowPressureHeater.heat()
  const secondaryHeatAtStart = secondaryHeat()
  let secondary = NO_SECONDARY_ENERGY
  let feedTemperature = highPressureHeater.outlet(deaerator.temperature())
  let lowPressureTemperature = lowPressureHeater.outlet(hotwell.temperature())
  // Where steam leaves the turbine, as the heaters and the deaerator asked at the last step
  const atRest = turbineSideAtStart(loaded)
  let bleed: Bleed = atRest.bleed
  let streams = atRest.streams
  const reheater = createReheater(loaded !== null)
  let { reheaterFlow, separatorOutlet, lowPressureInlet, exhaustMoisture, highPressureWanted } = atRest
  // At rest the heating from outside warms what comes in, unless the turbine does it
  let heating =
    heatedTo === null || loaded
      ? 0
      : warming(steamGenerator.readout().feedPumpFlow, condenser.temperature(), heatedTo)
  let heat = NO_HEAT
  let pressureControl = start.pressureControl
  const pressurizer = createPressurizer(start.pressure, start.coolantAverage)
  let mass = loopMass(start.coolantAverage)

  // The saturation table ends where the water data does, so no pressure or temperature can make this fail
  const marginToBoiling = () => atPressure(pressurizer.pressure()).temperature - loop.core

  // kg/s through the feedwater valve, with these kg/s the deaerator has
  const mainFlow = (fed: number) => Math.min(feedwaterValve.demand(), feedPumps.capacity(), fed)

  // A switch to automatic starts from the present flow
  const startFromPresent = (current: string, next: string) => {
    if (next === "automatic" && current !== next)
      levelControl.startFrom(steamGenerator.readout().feedwaterFlow)
  }

  // Answers with a refusal reason, or null when accepted
  const switchStartUpFeedMode = (mode: StartUpFeedMode): string | null => {
    const current = startUpFeedPump.mode()
    const reason = startUpFeedPump.setMode(mode)
    if (reason === null) startFromPresent(current, mode)
    return reason
  }

  const stopMainFeed = () => {
    for (const pump of feedPumps.readout().feedPumps.keys()) feedPumps.switchPump(pump, false)
    feedwaterValve.shut()
  }

  // kg/s level control can have of the valve in automatic, with these kg/s the deaerator has
  const automaticValveRoom = (fed: number) =>
    feedwaterValve.mode() === "automatic" ? Math.min(FEEDWATER_VALVE_FLOW, feedPumps.capacity(), fed) : 0

  // kg/s level control can have of the start-up feed pump in automatic
  const automaticPumpRoom = (dt: number) =>
    startUpFeedPump.mode() === "automatic" && startUpFeedPump.running()
      ? Math.min(START_UP_FEED_MOST, hotwell.stock(dt))
      : 0

  // Stops what a trip stops, a tripped feed pump until the operator starts it, and starts the pump that stands by
  const protectFeedwater = () => {
    const feeding = feedPumps.capacity() > 0
    const came = feedTrips.step(
      { steamGenerator: steamGenerator.level(), deaerator: deaerator.level() },
      { feed: feeding, startUp: startUpFeedPump.running() },
    )
    if (came.high || came.low) stopMainFeed()
    if (came.high) startUpFeedPump.trip()
    const automatic = startUpFeedPump.watch({
      levelLow: beyond("levelLowScram", steamGenerator.level()),
      feedPumpsLost: came.low && feeding,
      levelHigh: feedTrips.highBlock() !== null,
    })
    if (automatic) switchStartUpFeedMode("automatic")
  }

  const demandPercent = () => {
    const demand = bypass.demand()
    return demand === null ? null : demand * 100
  }

  const bypassReadout = (): BypassReadout => {
    const pressure = steamGenerator.pressure()
    // With the feedwater of the flow through the valve as far open as it may be, not of the present one
    const most = bypassFlow(bypass.maxOpening(), pressure)
    const fed = feedTemperature
    const takes = most * (atPressure(pressure).steamEnthalpy - tabledFeedwaterEnthalpy(fed))
    const arriving =
      steamGeneratorConductance(loop.flow) * (coolantAverage(loop) - steamGenerator.temperature())
    const steamGeneratorHeat = (arriving / FULL_POWER_MW) * 100
    // Nothing unless the isolation valves are fully open: while they travel there is no limit to warn of
    const bypassLimit = isolationValves.opening() === 1 ? (takes / 1000 / FULL_POWER_MW) * 100 : 0
    const raised = atPressure(pressure).steamEnthalpy - tabledFeedwaterEnthalpy(feedTemperature)
    const turbineHeat = (((turbineFlow() + reheaterFlow) * raised) / 1000 / FULL_POWER_MW) * 100
    // While the load rises the turbine takes a little more than arrives: no more room than the limit from that
    const taken = Math.min(turbineHeat, Math.max(steamGeneratorHeat, 0))
    return {
      bypassOpening: bypass.opening() * 100,
      bypassMode: bypass.mode(),
      bypassSignal: bypass.signal(),
      bypassSetpoint: bypass.setpoint(),
      bypassDemand: demandPercent(),
      bypassOverride: bypass.override(),
      bypassMaxOpening: bypass.maxOpening() * 100,
      condenserShutOff: bypass.condenserCause() !== null,
      condenserShutOffCause: bypass.condenserCause(),
      steamGeneratorHeat,
      bypassLimit,
      bypassRoom: bypassLimit - (steamGeneratorHeat - taken),
      turbineHeat,
      bypassHeatZones: bypassHeatZones(bypassLimit, turbineHeat),
    }
  }

  return {
    // The steam at the turbine valve as it is now, for a turbine that starts on load
    turbineInlet: (): TurbineInlet => ({
      pressure: steamGenerator.pressure(),
      condenserPressure: condenser.pressure(),
      isolation: isolationValves.opening(),
      bleed,
      reheaterShare: loaded ? 1 : 0,
    }),
    // Takes the MW the core produces, whether the turbine glands are sealed against air, and what the turbine draws of
    // the steam at its valve
    step: (
      dt: number,
      core: number,
      sealed = true,
      turbine: (inlet: TurbineInlet) => TurbineSteam = () => NO_TURBINE_STEAM,
    ) => {
      const pressure = pressurizer.pressure()
      const coolant = coolantAverage(loop)
      const pumpHeat = running() * PUMP_HEAT_MW
      heat = {
        core,
        pumps: pumpHeat,
        residualHeatRemoval: residualHeatRemoval
          ? residualHeatRemovalPower(core + pumpHeat, coolant, loopCapacity(loop, pressure))
          : 0,
        steamGenerator: steamGeneratorConductance(loop.flow) * (coolant - steamGenerator.temperature()),
      }
      const { state, stored } = stepLoop(loop, heat, running(), pressure, dt)
      loop = state
      const inSteam = steamGenerator.pressure()
      bypass.sense(coolantAverage(loop))
      const reference = referenceTemperature(turbineLoadOf(turbineFlow()))
      bypass.senseDifference(coolantAverage(loop) - reference, turbineTripped())
      isolationValves.step(dt)
      // With the isolation valves switched shut the bypass keeps its opening
      bypass.step(inSteam, dt, !isolationValves.switchedOpen())
      const behind = condenser.pressure()
      // By the turbine flow of the step before: without it the reheater has nothing to do
      const share = reheater.step(dt, turbineFlow() > 0)
      const drawn = turbine({
        pressure: inSteam,
        condenserPressure: behind,
        isolation: isolationValves.opening(),
        bleed,
        reheaterShare: share,
      })
      const out = turbineAt(
        { flow: drawn.flow, pressure: inSteam, condenserPressure: behind, share, bleed },
        { deaerator: deaerator.temperature(), hotwell: hotwell.temperature() },
      )
      reheaterFlow = out.reheater.flow
      separatorOutlet = out.separatorOutlet
      lowPressureInlet = out.lowPressureInlet
      exhaustMoisture = out.exhaustMoisture
      const lowPressureDrained = { flow: out.lowPressureHeater.flow, enthalpy: out.lowPressureCooled }
      const toSea = [out.exhaust, out.lowPressureDrain, lowPressureDrained]
      condenser.step(toCondenser(inSteam, toSea), dt, hotwell.temperature(), sealed)
      senseCondenser()
      // The steam of the bypass and what the condenser gets of the turbine goes into the hotwell, the drains of the high
      // pressure heater and the separator and the steam of the deaerator go into the deaerator, and the steam of the
      // relief and safety valves is lost
      // The reheater takes its main steam from behind the isolation valves, beside the turbine
      const dumped = bypassSteam(inSteam) + drawn.flow + out.reheater.flow
      const released = steamValves.step(inSteam)
      // The reheater's drain condenses on in the high pressure heater. What the heater does not ask for of its heat
      // leaves with the drain, which is then warmer
      const fromReheater = fromReheaterDrain(out)
      const passedOn = Math.max(fromReheater - highPressureWanted, 0)
      const besideSteam = heaterDrains(out, passedOn)
      const drains = {
        flow: besideSteam.flow + out.deaerator.flow,
        power: besideSteam.power + out.deaerator.flow * out.deaerator.enthalpy,
      }
      const condensed = (dumped - drains.flow) * dt
      // The condensate pumps pass what the hotwell holds, the deaerator valve first and reject with the rest. The
      // feed pumps draw on the deaerator, and the start-up feed pump on the storage tank
      const capacity = condensatePumps.capacity()
      // In automatic the pump's setting is that of the step before, until level control has asked
      const held = Math.min(startUpFeedPump.demand(), hotwell.stock(dt))
      const source = Math.min(hotwell.available(condensed, dt, held), capacity)
      // Level control asks for one flow; each path in automatic gives what the other leaves of it
      const fed = deaerator.available(source, dt, drains.flow)
      const byHandBeside = startUpFeedPump.mode() === "manual" ? held : 0
      const least = byHandBeside + (feedwaterValve.mode() === "manual" ? mainFlow(fed) : 0)
      const asked = levelControl.step(
        {
          steam: dumped + released,
          level: steamGenerator.level(),
          programmed: steamGenerator.programmed(),
          least,
          most: least + automaticValveRoom(fed) + automaticPumpRoom(dt),
        },
        dt,
      )
      feedwaterValve.step(asked - byHandBeside, feedPumps.capacity() > 0, dt)
      const main = mainFlow(fed)
      startUpFeedPump.step(asked - main)
      const beside = Math.min(startUpFeedPump.demand(), hotwell.stock(dt))
      const before = deaerator.temperature()
      const highPressureTarget = heaterTarget(HIGH_PRESSURE_EXTRACTION, drawn.flow, before)
      highPressureHeater.step(highPressureTarget, dt)
      feedTemperature = highPressureHeater.outlet(before)
      const enthalpy = tabledFeedwaterEnthalpy(feedTemperature)
      const steamed = steamGenerator.step(
        heat.steamGenerator,
        dumped + released,
        dt,
        { flow: main, enthalpy },
        { flow: beside, enthalpy: startUpEnthalpy },
      )
      startUpFeedFlow = steamed.startUp
      const inflow = deaerator.admits(steamed.feedPumps, source, dt, drains.flow)
      // A full deaerator passes what it cannot take back to the hotwell, as warm as it is
      const over = deaerator.overflow(inflow, drains.flow, steamed.feedPumps, dt) * dt
      const gathered = condensed + over
      const gatheredAt =
        gathered > 0
          ? (condensed * condenser.temperature() + over * deaerator.temperature()) / gathered
          : condenser.temperature()
      const carried = hotwell.step(
        gathered,
        gatheredAt,
        inflow,
        released * dt,
        dt,
        capacity - inflow,
        steamed.startUp,
      )
      const cold = hotwell.temperature()
      const lowPressureTarget = heaterTarget(LOW_PRESSURE_EXTRACTION, drawn.flow, cold)
      lowPressureHeater.step(lowPressureTarget, dt)
      lowPressureTemperature = lowPressureHeater.outlet(cold)
      const warmed = deaerator.step(
        inflow,
        lowPressureTemperature,
        steamed.feedPumps + over / dt,
        dt,
        drains,
        drawn.flow,
      )
      protectFeedwater()
      // MW the two heaters give their water
      const toFeedwater = (steamed.feedPumps * (enthalpy - tabledFeedwaterEnthalpy(before))) / 1000
      const toCondensate = warming(inflow, cold, lowPressureTemperature)
      const highPressureGives = out.highPressureHeater.enthalpy - out.highPressureDrain
      const lowPressureGives = out.lowPressureHeater.enthalpy - out.lowPressureCooled
      const condensing = (out.highPressureHeater.flow * highPressureGives) / 1000 + fromReheater - passedOn
      highPressureHeater.exchange(condensing, toFeedwater, dt)
      lowPressureHeater.exchange((out.lowPressureHeater.flow * lowPressureGives) / 1000, toCondensate, dt)
      // After the deaerator, as the feedwater is drawn at the temperature it has mixed and been heated to
      const pumped =
        (steamed.feedPumps * (enthalpy - WATER_HEAT * deaerator.temperature())) / 1000 - toFeedwater
      heating = warmed
      // What the heaters and the deaerator ask of the turbine at the next step
      highPressureWanted = highPressureDuty(steamed.feedPumps, deaerator.temperature(), highPressureTarget)
      const toExhaust = deaerator.steamDemand(
        drawn.flow,
        out.deaerator.enthalpy,
        inflow,
        lowPressureTemperature,
        besideSteam,
      )
      bleed = {
        // The reheater's drain takes over a part of the extraction steam
        highPressure: bled(drawn.flow, Math.max(highPressureWanted - fromReheater, 0), highPressureGives),
        deaerator: drawn.flow > 0 ? Math.min(toExhaust / drawn.flow, MOST_BLEED) : 0,
        lowPressure: bled(drawn.flow, warming(inflow, cold, lowPressureTarget), lowPressureGives),
      }
      streams = flowsOf(out)
      const toSeaHeat = condenser.condensingHeat()
      secondary = {
        primary: secondary.primary + heat.steamGenerator * dt,
        feedwaterHeating: secondary.feedwaterHeating + heating * dt,
        feedPumps: secondary.feedPumps + pumped * dt,
        makeup: secondary.makeup + carried.makeup,
        startUpFeed: secondary.startUpFeed + carried.startUpFeed,
        turbine: secondary.turbine + (drawn.flow * drawn.drop * dt) / 1000,
        coolingWater: secondary.coolingWater + toSeaHeat.coolingWater * dt,
        reject: secondary.reject + carried.reject,
        atmosphere: secondary.atmosphere + (released * dt * atPressure(inSteam).steamEnthalpy) / 1000,
        uncooled: secondary.uncooled + toSeaHeat.uncooled * dt,
        stored: secondaryHeat() - secondaryHeatAtStart,
      }
      const average = coolantAverage(loop)
      const massBefore = mass
      mass = loopMass(average)
      const surged = pressurizer.step(
        {
          control: pressureControl,
          pumpRunning: running() > 0,
          setpoint: pressureSetpoint(average),
          coolant: average,
          hotLeg: loop.hot,
          coldLeg: loop.cold,
          expansion: (massBefore - mass) / dt,
        },
        dt,
      )
      // The pressurizer's share: heaters, heat loss, valve discharge and the water it exchanges with the loop. The heat
      // the steam generator takes leaves the loop's stored energy for its own, or leaves with steam
      energy = {
        added: energy.added + (heat.core + heat.pumps) * dt + surged.added,
        removed: energy.removed + heat.residualHeatRemoval * dt + steamed.removed + surged.removed,
        stored: energy.stored + stored + steamed.stored + surged.stored,
      }
    },
    switchPump: (pump: number, on: boolean): string | null => {
      if (!isPump(pump)) return `No reactor coolant pump ${pump + 1}`
      if (on && !pumps[pump] && pressurizer.pressure() < PUMP_MIN_PRESSURE - ROUNDING)
        return `Pump ${pump + 1} start refused: pressure below ${PUMP_MIN_PRESSURE} bar`
      pumps[pump] = on
      return null
    },
    switchCoolingWaterPump: (pump: number, on: boolean): string | null => {
      const reason = condenser.switchPump(pump, on)
      // At once, also while the plant stands still
      senseCondenser()
      return reason
    },
    coolingWaterPumpRunning: condenser.running,
    cooled: condenser.cooled,
    switchCondensatePump: condensatePumps.switchPump,
    condensatePumpRunning: condensatePumps.running,
    switchFeedPump: (pump: number, on: boolean): string | null => {
      const cause = feedTrips.feedBlock()
      if (on && cause !== null) return `Feed pump ${pump + 1} start refused: ${cause}`
      return feedPumps.switchPump(pump, on)
    },
    feedPumpRunning: feedPumps.running,
    switchStartUpFeedPump: (position: StartUpFeedSwitch): string | null => {
      const cause = feedTrips.highBlock()
      if (position === "on" && cause !== null) return `Start-up feed pump start refused: ${cause}`
      startUpFeedPump.switch(position)
      return null
    },
    startUpFeedSwitch: startUpFeedPump.position,
    setStartUpFeedFlow: startUpFeedPump.setFlow,
    releaseStartUpFeedKnob: startUpFeedPump.release,
    // The trip on high level holds the valve shut
    setFeedwaterValveOpening: (percent: number, held?: boolean): string | null => {
      const cause = feedTrips.highBlock()
      if (cause !== null) return `Feedwater valve refused: ${cause}`
      return feedwaterValve.setOpening(percent, held)
    },
    feedPumpsTripped: feedTrips.warning,
    releaseFeedwaterKnob: feedwaterValve.release,
    switchFeedwaterValveMode: (mode: FeedwaterValveMode) => {
      startFromPresent(feedwaterValve.mode(), mode)
      feedwaterValve.setMode(mode)
    },
    switchStartUpFeedMode,
    switchVacuumPump: (pump: number, position: VacuumSwitch) => condenser.switchVacuumPump(pump, position),
    vacuumSwitch: condenser.vacuumSwitch,
    switchHotwellValve: (valve: HotwellValve, position: ValveSwitch) => hotwell.switchValve(valve, position),
    hotwellValveSwitch: hotwell.position,
    switchDeaeratorValve: deaerator.switchValve,
    switchDeaeratorHeating: deaerator.switchHeating,
    switchReheaterSteam: reheater.switch,
    reheaterSteamOn: reheater.switchedOn,
    deaeratorHeatingOn: deaerator.heatingOn,
    deaeratorValveSwitch: deaerator.position,
    deaeratorLevel: deaerator.level,
    switchPressureControl: (on: boolean) => {
      pressureControl = on
    },
    switchResidualHeatRemoval: (on: boolean): string | null => {
      const block = residualHeatRemovalBlock(pressurizer.pressure(), coolantAverage(loop))
      if (on && !residualHeatRemoval && block) return `Residual heat removal refused: ${block}`
      residualHeatRemoval = on
      return null
    },
    switchBypassMode: (mode: BypassMode) => bypass.setMode(mode, steamGenerator.pressure()),
    switchBypassSignal: (signal: BypassSignal) => bypass.setSignal(signal, steamGenerator.pressure()),
    setBypassSetpoint: bypass.setSetpoint,
    setBypassOpening: bypass.setOpening,
    releaseBypassKnob: bypass.release,
    switchBypassOverride: bypass.switchOverride,
    switchSteamReliefMode: (mode: SteamReliefMode) => steamValves.setMode(mode, steamGenerator.pressure()),
    setSteamReliefOpening: steamValves.setOpening,
    releaseSteamReliefKnob: steamValves.release,
    switchIsolationValves: isolationValves.switch,
    isolationValvesSwitchedOpen: isolationValves.switchedOpen,
    // bar behind the isolation valves, for the gland steam: none with them fully shut
    steamPressureBehindIsolation: () => (isolationValves.opening() > 0 ? steamGenerator.pressure() : 0),
    // Why the bypass is shut off, for the status
    bypassBlocks: (): string[] => {
      const cause = bypass.condenserCause()
      if (cause !== null) return [CONDENSER_BLOCKS[cause]]
      return bypass.maxOpening() === 0 ? [BYPASS_BLOCK] : []
    },
    coolant: () => coolantAverage(loop),
    flow: () => loop.flow * 100,
    // Temperature of the coolant leaving the core
    outlet: () => loop.core,
    marginToBoiling,
    deltaT: () => loop.hot - loop.cold,
    fuel: () => loop.fuel,
    running: (pump: number) => pumps[pump] === true,
    runningPumps: running,
    // kg of coolant in the loop, without the pressurizer
    coolantMass: () => mass,
    inService: () => residualHeatRemoval,
    controlling: () => pressureControl,
    // Either pressurizer relief or safety valve
    pressurizerValveOpen: () => {
      const { pressurizerReliefValvesOpen, pressurizerSafetyValvesOpen } = pressurizer.readout()
      return pressurizerReliefValvesOpen || pressurizerSafetyValvesOpen
    },
    steamPressure: steamGenerator.pressure,
    steamGeneratorWater: steamGenerator.water,
    steamGeneratorLevel: steamGenerator.level,
    // kg/s, for the protections
    steamGeneratorFlows: () => {
      const { steamFlow, feedPumpFlow } = steamGenerator.readout()
      return { steamFlow, mainFeedwaterFlow: feedPumpFlow }
    },
    condenserPressure: condenser.pressure,
    condensate: hotwell.readout,
    bypassWarmEnough: bypass.warmEnough,
    steamValves: steamValves.readout,
    bypass: bypassReadout,
    exhaustMoisture: () => exhaustMoisture,
    pressure: pressurizer.pressure,
    readout: (): PrimaryReadout => {
      const vessel = pressurizer.readout()
      return {
        ...vessel,
        ...steamGenerator.readout(),
        ...bypassReadout(),
        ...condenser.readout(),
        ...hotwell.readout(),
        ...condensatePumps.readout(),
        ...deaerator.readout(),
        ...feedPumps.readout(),
        ...startUpFeedPump.readout(),
        startUpFeedFlow,
        feedPumpsTripped: feedTrips.warning(),
        ...feedwaterValve.readout(),
        ...steamValves.readout(),
        ...isolationValves.readout(),
        feedwaterHeating: heating,
        feedwaterTemperature: feedTemperature,
        lowPressureHeaterTemperature: lowPressureTemperature,
        turbineStreams: streams,
        reheaterSteam: reheater.switchedOn(),
        reheaterFlow,
        separatorOutletTemperature: separatorOutlet,
        lowPressureInletTemperature: lowPressureInlet,
        exhaustMoisture,
        secondaryEnergy: secondary,
        condenserPressureZones: CONDENSER_PRESSURE_ZONES,
        condensateZones: CONDENSATE_ZONES,
        steamGeneratorZones: STEAM_GENERATOR_ZONES,
        pressureControl,
        pressureSetpoint: pressureSetpoint(coolantAverage(loop)),
        coolantAverage: coolantAverage(loop),
        hotLeg: loop.hot,
        coldLeg: loop.cold,
        deltaT: loop.hot - loop.cold,
        fuel: loop.fuel,
        pumps: [...pumps],
        residualHeatRemoval,
        residualHeatRemovalBlocked:
          !residualHeatRemoval && residualHeatRemovalBlock(vessel.pressure, coolantAverage(loop)) !== null,
        flow: loop.flow * 100,
        marginToBoiling: marginToBoiling(),
        heat,
        energy,
      }
    },
  }
}

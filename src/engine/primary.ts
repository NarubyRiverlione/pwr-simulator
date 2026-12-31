/**
 * The primary loop as the engine uses it: the pumps, residual heat removal and pressure control the operator switches,
 * the loop they drive, its pressurizer, the steam generator with its bypass, relief and safety valves, the main steam isolation valves, the turbine behind them, the condenser behind the bypass and the turbine, the hotwell with its tank and condensate pumps, the deaerator, the feed pumps, the feedwater valve and the start-up feed pump, level control of the steam generators, the trips of the feed pumps, the high pressure heater, the energy totals of the plant and those of the secondary side. Commands answer with a refusal reason, or null when
 * accepted.
 */
import { turbineLoadOf } from "./generator.ts"
import { referenceTemperature } from "./reference.ts"
import { BYPASS_RATED_FLOW, BYPASS_SETPOINT, bypassFlow, createBypass } from "./bypass.ts"
import type { BypassMode, BypassSignal, CondenserCause } from "./bypass.ts"
import { createCondensatePumps } from "./condensatePumps.ts"
import type { CondensatePumpsReadout } from "./condensatePumps.ts"
import { createCondenser } from "./condenser.ts"
import type { CondenserReadout } from "./condenser.ts"
import { FULL_POWER_MW } from "./core/core.ts"
import { longRunLevel } from "./core/decayHeat.ts"
import { createDeaerator, deaeratorTarget, warming } from "./deaerator.ts"
import type { DeaeratorReadout } from "./deaerator.ts"
import {
  createHighPressureHeater,
  feedwaterHeating,
  feedwaterTemperature,
  FULL_LOAD_STEAM,
  steamFlowFor,
  tabledFeedwaterEnthalpy,
} from "./feedwater.ts"
import { createFeedPumps } from "./feedPumps.ts"
import { createFeedTrips } from "./feedTrips.ts"
import type { FeedPumpsReadout } from "./feedPumps.ts"
import { createFeedwaterValve, FEEDWATER_VALVE_FLOW } from "./feedwaterValve.ts"
import type { FeedwaterValveMode, FeedwaterValveReadout } from "./feedwaterValve.ts"
import { createHotwell, TANK_TEMPERATURE, WATER_HEAT } from "./hotwell.ts"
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
    // MW at the last step: the deaerator and the high pressure heater together
    readonly feedwaterHeating: number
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

// MJ of the secondary side since the preset was loaded. In: from the primary loop, from the feedwater heating, with
// the makeup water and with the water of the start-up feed pump. Out: as work to the shaft of the turbine, to the cooling water, with the reject water, with the steam to the atmosphere and, not taken,
// with the steam that reaches a condenser without cooling water, while the bypass shuts. Stored: in the steam
// generators, the hotwell and the deaerator
export type SecondaryEnergy = {
  readonly primary: number
  readonly feedwaterHeating: number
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
  if (start.startUpFeedSwitch === "on") return { bySmallPump: wanted, byValve: 0 }
  const byValve = start.feedPumps.includes(true) ? Math.min(wanted, FULL_LOAD_STEAM) : 0
  return { bySmallPump: 0, byValve }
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
  const boiling = Math.min(start.coolantAverage, held.temperature)
  const atStart = steamGeneratorConductance(flowTarget(running())) * (start.coolantAverage - boiling)
  // A heated deaerator starts at the temperature of the preset's load
  const heatedTo = start.deaeratorHeating ? deaeratorTarget(start.power / 100) : null
  // kJ/kg of the water of the start-up feed pump
  const startUpEnthalpy = WATER_HEAT * TANK_TEMPERATURE
  // Where the setpoint is reached, the bypass stands open enough to take what arrives, as far as it can
  const wanted = smallPumpFeeds
    ? (atStart * 1000) / (held.steamEnthalpy - startUpEnthalpy)
    : steamFlowFor(atStart, held.steamEnthalpy, heatedTo ?? 0)
  const needed = wanted / BYPASS_RATED_FLOW
  const bypass = createBypass(boiling < start.coolantAverage ? needed : 0, record)
  bypass.sense(start.coolantAverage)
  const isolationValves = createIsolationValves(start.isolationValves, record)
  // kg/s through the bypass: the isolation valves before it pass their part
  const bypassSteam = (pressure: number) => isolationValves.opening() * bypassFlow(bypass.opening(), pressure)
  const leaving = bypassSteam(atTemperature(boiling).pressure)
  const steamGenerator = createSteamGenerator(boiling, leaving, smallPumpFeeds)
  // The bypass valve takes no heat out of the steam; the turbine takes its work out of it, and the two mix
  const toCondenser = (pressure: number, drawn: TurbineSteam = NO_TURBINE_STEAM) => {
    const bypassed = bypassSteam(pressure)
    const { steamEnthalpy } = atPressure(pressure)
    if (drawn.flow === 0) return { flow: bypassed, enthalpy: steamEnthalpy }
    const flow = bypassed + drawn.flow
    return { flow, enthalpy: steamEnthalpy - (drawn.flow * drawn.drop) / flow }
  }
  const condenser = createCondenser(start.coolingWaterPumps, toCondenser(atTemperature(boiling).pressure), {
    switches: start.vacuumSwitches,
    record,
  })
  const senseCondenser = () => bypass.senseCondenser(condenser.cooled(), condenser.pressure())
  senseCondenser()
  // The water at rest is as warm as what condenses
  const hotwell = createHotwell(condenser.temperature())
  const condensatePumps = createCondensatePumps(start.condensatePumps)
  // Unheated it starts as warm as the condensate that comes into it
  const deaerator = createDeaerator(heatedTo ?? condenser.temperature(), {
    heating: start.deaeratorHeating,
  })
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
  const heater = createHighPressureHeater(leaving)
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
  const secondaryHeat = () => steamGenerator.heat() + hotwell.heat() + deaerator.heat()
  const secondaryHeatAtStart = secondaryHeat()
  let secondary = NO_SECONDARY_ENERGY
  let feedTemperature = heater.outlet(deaerator.temperature())
  // At rest the deaerator warms what comes in, where its load asks for the temperature it has
  const atRest = () => {
    const flow = steamGenerator.readout().feedPumpFlow
    const held = heatedTo !== null && deaeratorTarget(steamGenerator.load()) >= heatedTo
    const warmed = held ? warming(flow, condenser.temperature(), heatedTo) : 0
    return warmed + feedwaterHeating(flow, tabledFeedwaterEnthalpy(feedTemperature), deaerator.temperature())
  }
  let heating = atRest()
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
    const fed = Math.max(feedwaterTemperature(most), deaerator.temperature())
    const takes = most * (atPressure(pressure).steamEnthalpy - tabledFeedwaterEnthalpy(fed))
    const arriving =
      steamGeneratorConductance(loop.flow) * (coolantAverage(loop) - steamGenerator.temperature())
    const steamGeneratorHeat = (arriving / FULL_POWER_MW) * 100
    // Nothing unless the isolation valves are fully open: while they travel there is no limit to warn of
    const bypassLimit = isolationValves.opening() === 1 ? (takes / 1000 / FULL_POWER_MW) * 100 : 0
    const raised = atPressure(pressure).steamEnthalpy - tabledFeedwaterEnthalpy(feedTemperature)
    const turbineHeat = ((turbineFlow() * raised) / 1000 / FULL_POWER_MW) * 100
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
      const drawn = turbine({
        pressure: inSteam,
        condenserPressure: condenser.pressure(),
        isolation: isolationValves.opening(),
      })
      condenser.step(toCondenser(inSteam, drawn), dt, hotwell.temperature(), sealed)
      senseCondenser()
      // The steam of the bypass and the turbine goes into the hotwell, that of the relief and safety valves is lost
      const dumped = bypassSteam(inSteam) + drawn.flow
      const released = steamValves.step(inSteam)
      const condensed = dumped * dt
      // The condensate pumps pass what the hotwell holds, the deaerator valve first and reject with the rest. The
      // feed pumps draw on the deaerator, and the start-up feed pump on the storage tank
      const capacity = condensatePumps.capacity()
      // In automatic the pump's setting is that of the step before, until level control has asked
      const held = Math.min(startUpFeedPump.demand(), hotwell.stock(dt))
      const source = Math.min(hotwell.available(condensed, dt, held), capacity)
      // Level control asks for one flow; each path in automatic gives what the other leaves of it
      const fed = deaerator.available(source, dt)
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
      heater.step(dumped + released, dt)
      feedTemperature = heater.outlet(deaerator.temperature())
      const enthalpy = tabledFeedwaterEnthalpy(feedTemperature)
      const steamed = steamGenerator.step(
        heat.steamGenerator,
        dumped + released,
        dt,
        { flow: main, enthalpy },
        { flow: beside, enthalpy: startUpEnthalpy },
      )
      startUpFeedFlow = steamed.startUp
      const inflow = deaerator.admits(steamed.feedPumps, source, dt)
      const carried = hotwell.step(
        condensed,
        condenser.temperature(),
        inflow,
        released * dt,
        dt,
        capacity - inflow,
        steamed.startUp,
      )
      const warmed = deaerator.step(
        inflow,
        hotwell.temperature(),
        steamed.feedPumps,
        dt,
        steamGenerator.load(),
      )
      protectFeedwater()
      // After the deaerator, as the feedwater is drawn at the temperature it has mixed and been heated to
      heating = warmed + feedwaterHeating(steamed.feedPumps, enthalpy, deaerator.temperature())
      const condensing = condenser.condensingHeat()
      secondary = {
        primary: secondary.primary + heat.steamGenerator * dt,
        feedwaterHeating: secondary.feedwaterHeating + heating * dt,
        makeup: secondary.makeup + carried.makeup,
        startUpFeed: secondary.startUpFeed + carried.startUpFeed,
        turbine: secondary.turbine + (drawn.flow * drawn.drop * dt) / 1000,
        coolingWater: secondary.coolingWater + condensing.coolingWater * dt,
        reject: secondary.reject + carried.reject,
        atmosphere: secondary.atmosphere + (released * dt * atPressure(inSteam).steamEnthalpy) / 1000,
        uncooled: secondary.uncooled + condensing.uncooled * dt,
        stored: secondaryHeat() - secondaryHeatAtStart,
      }
      const average = coolantAverage(loop)
      const before = mass
      mass = loopMass(average)
      const surged = pressurizer.step(
        {
          control: pressureControl,
          pumpRunning: running() > 0,
          setpoint: pressureSetpoint(average),
          coolant: average,
          hotLeg: loop.hot,
          coldLeg: loop.cold,
          expansion: (before - mass) / dt,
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

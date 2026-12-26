/**
 * The primary loop as the engine uses it: the pumps, residual heat removal and pressure control the operator switches,
 * the loop they drive, its pressurizer, the steam generator with its bypass, relief and safety valves, the condenser behind the bypass, the hotwell with its tank and the energy totals. Commands answer with a refusal reason, or null when
 * accepted.
 */
import { BYPASS_RATED_FLOW, BYPASS_SETPOINT, bypassFlow, createBypass } from "./bypass.ts"
import type { BypassMode, CondenserCause } from "./bypass.ts"
import { createCondenser } from "./condenser.ts"
import type { CondenserReadout } from "./condenser.ts"
import { FULL_POWER_MW } from "./core/core.ts"
import { longRunLevel } from "./core/decayHeat.ts"
import { tabledFeedwaterEnthalpy, steamFlowFor } from "./feedwater.ts"
import { createHotwell } from "./hotwell.ts"
import type { HotwellReadout, HotwellValve, ValveSwitch } from "./hotwell.ts"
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
import { createSteamGenerator, steamGeneratorConductance } from "./steamGenerator.ts"
import type { SteamGeneratorReadout } from "./steamGenerator.ts"
import { bypassHeatZones, CONDENSATE_ZONES, CONDENSER_PRESSURE_ZONES } from "./protection/limits.ts"
import type { BypassHeatZone, CondensateZone, CondenserPressureZone } from "./protection/limits.ts"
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
  SteamValvesReadout &
  Pick<PlantState, "pressureControl"> & {
    readonly condenserPressureZones: readonly CondenserPressureZone[]
    readonly condensateZones: readonly CondensateZone[]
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

export type BypassReadout = {
  // Percent open
  readonly bypassOpening: number
  readonly bypassMode: BypassMode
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

export function createPrimaryLoop(start: PlantState, record?: (text: string) => void) {
  const pumps = [...start.pumps]
  const running = () => pumps.filter(Boolean).length
  let residualHeatRemoval = start.residualHeatRemoval
  // At rest the steam generator is as warm as the coolant, or held at the bypass setpoint with the heat arriving
  const fromCore = longRunLevel(start.decayHeat / 100) * FULL_POWER_MW
  const held = atPressure(BYPASS_SETPOINT)
  const boiling = Math.min(start.coolantAverage, held.temperature)
  const atStart = steamGeneratorConductance(flowTarget(running())) * (start.coolantAverage - boiling)
  // Where the setpoint is reached, the bypass stands open enough to take what arrives, as far as it can
  const needed = steamFlowFor(atStart, held.steamEnthalpy) / BYPASS_RATED_FLOW
  const bypass = createBypass(boiling < start.coolantAverage ? needed : 0, record)
  bypass.sense(start.coolantAverage)
  const leaving = bypassFlow(bypass.opening(), atTemperature(boiling).pressure)
  const steamGenerator = createSteamGenerator(boiling, atStart, leaving)
  // The bypass valve takes no heat out of the steam
  const toCondenser = (pressure: number) => ({
    flow: bypassFlow(bypass.opening(), pressure),
    enthalpy: atPressure(pressure).steamEnthalpy,
  })
  const condenser = createCondenser(start.coolingWaterPumps, toCondenser(atTemperature(boiling).pressure), {
    switches: start.vacuumSwitches,
    record,
  })
  const senseCondenser = () => bypass.senseCondenser(condenser.cooled(), condenser.pressure())
  senseCondenser()
  // The water at rest is as warm as what condenses
  const hotwell = createHotwell(condenser.temperature())
  const steamValves = createSteamValves(record)
  let loop: LoopState = loopAtRest(
    start.coolantAverage,
    start.fuel,
    running(),
    atStart,
    start.pressure,
    fromCore,
  )
  let energy = { ...start.energy }
  let heat = NO_HEAT
  let pressureControl = start.pressureControl
  const pressurizer = createPressurizer(start.pressure, start.coolantAverage)
  let mass = loopMass(start.coolantAverage)

  // The saturation table ends where the water data does, so no pressure or temperature can make this fail
  const marginToBoiling = () => atPressure(pressurizer.pressure()).temperature - loop.core

  const demandPercent = () => {
    const demand = bypass.demand()
    return demand === null ? null : demand * 100
  }

  const bypassReadout = (): BypassReadout => {
    const pressure = steamGenerator.pressure()
    // With the feedwater of the flow through the valve as far open as it may be, not of the present one
    const most = bypassFlow(bypass.maxOpening(), pressure)
    const takes = most * (atPressure(pressure).steamEnthalpy - tabledFeedwaterEnthalpy(most))
    const arriving =
      steamGeneratorConductance(loop.flow) * (coolantAverage(loop) - steamGenerator.temperature())
    const steamGeneratorHeat = (arriving / FULL_POWER_MW) * 100
    const bypassLimit = (takes / 1000 / FULL_POWER_MW) * 100
    return {
      bypassOpening: bypass.opening() * 100,
      bypassMode: bypass.mode(),
      bypassSetpoint: bypass.setpoint(),
      bypassDemand: demandPercent(),
      bypassOverride: bypass.override(),
      bypassMaxOpening: bypass.maxOpening() * 100,
      condenserShutOff: bypass.condenserCause() !== null,
      condenserShutOffCause: bypass.condenserCause(),
      steamGeneratorHeat,
      bypassLimit,
      bypassRoom: bypassLimit - steamGeneratorHeat,
      bypassHeatZones: bypassHeatZones(bypassLimit),
    }
  }

  return {
    // Takes the MW the core produces
    step: (dt: number, core: number) => {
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
      bypass.step(inSteam, dt)
      condenser.step(toCondenser(inSteam), dt, hotwell.temperature())
      senseCondenser()
      // The bypass steam goes into the hotwell, that of the relief and safety valves is lost
      const bypassed = bypassFlow(bypass.opening(), inSteam)
      const released = steamValves.step(inSteam)
      const condensed = bypassed * dt
      const supply = hotwell.available(condensed, dt)
      const steamed = steamGenerator.step(heat.steamGenerator, bypassed + released, dt, supply)
      hotwell.step(condensed, condenser.temperature(), steamed.feedwater, released * dt, dt)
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
    switchVacuumPump: (pump: number, position: VacuumSwitch) => condenser.switchVacuumPump(pump, position),
    vacuumSwitch: condenser.vacuumSwitch,
    switchHotwellValve: (valve: HotwellValve, position: ValveSwitch) => hotwell.switchValve(valve, position),
    hotwellValveSwitch: hotwell.position,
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
    setBypassSetpoint: bypass.setSetpoint,
    setBypassOpening: bypass.setOpening,
    releaseBypassKnob: bypass.release,
    switchBypassOverride: bypass.switchOverride,
    switchSteamReliefMode: (mode: SteamReliefMode) => steamValves.setMode(mode, steamGenerator.pressure()),
    setSteamReliefOpening: steamValves.setOpening,
    releaseSteamReliefKnob: steamValves.release,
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
        ...steamValves.readout(),
        condenserPressureZones: CONDENSER_PRESSURE_ZONES,
        condensateZones: CONDENSATE_ZONES,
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

/**
 * The two-region pressurizer (ADR 0006): water and a steam bubble in a fixed volume, which can differ in temperature.
 * The steam is taken as saturated at its density, so squeezing the bubble raises the pressure at once; the water flashes
 * or takes up steam until the two agree again. Loop expansion surges in and out, and the level is held automatically by
 * a slow exchange with the loop. Colder surge water stays at the bottom for a while: it squeezes the bubble at once but
 * cools the water only as it mixes in, and it is the first to leave again. Mass and internal energy are conserved; the water temperature follows from the energy.
 */
import {
  backupOutput,
  BACKUP_HEATERS,
  dischargeFlow,
  PROPORTIONAL_HEATERS,
  proportionalOutput,
  SPRAY_FLOW,
  sprayOutput,
  valvesAt,
} from "./pressureControl.ts"
import type { Valves } from "./pressureControl.ts"
import type { PlantState } from "./presets.ts"
import { atPressure, atSteamDensity, atTemperature } from "./saturation.ts"
import type { SaturationPoint } from "./saturation.ts"

// m³
export const PRESSURIZER_VOLUME = 51
// Level in percent: at no load, and rising with the coolant temperature to the one at full power (A)
const LEVEL_LOW = 25
const LEVEL_HIGH = 60
const LEVEL_FROM = 292
const LEVEL_TO = 309
// Seconds in which a level error is worked off (A)
const LEVEL_TIME_CONSTANT = 600
// The level stays within these; a solid or empty pressurizer is not modelled
const LEVEL_MIN = 2
const LEVEL_MAX = 98
// kW lost to the surroundings: what the proportional heaters give at the setpoint, so that control holds it there (A)
export const HEAT_LOSS = proportionalOutput(0) * PROPORTIONAL_HEATERS
// Below this °C the loss falls away towards the surroundings (A)
const LOSS_FULL_ABOVE = 220
const SURROUNDINGS = 20
// Seconds in which water above its boiling point flashes (A)
const FLASH_TIME_CONSTANT = 10
// kW/K with which steam condenses on colder water (A)
const INTERFACE_CONDUCTANCE = 20
// Seconds in which the cold layer of surge water mixes into the rest (A)
const MIXING_TIME_CONSTANT = 3600
// kJ per bar and m³
const BAR_M3 = 100

type Vessel = {
  // kg
  readonly water: number
  readonly steam: number
  // °C of the water above the cold layer
  readonly waterTemperature: number
  // kg of surge water in the cold layer and the kJ it is short of the water above
  readonly layer: number
  readonly deficit: number
}

export type PressurizerInput = {
  // Pressure control on or off
  readonly control: boolean
  // Any reactor coolant pump switched on; without one nothing drives the normal spray (ADR 0006)
  readonly pumpRunning: boolean
  // bar
  readonly setpoint: number
  // °C of the coolant: the average for the level, the hot leg for the surge and the cold leg for the spray
  readonly coolant: number
  readonly hotLeg: number
  readonly coldLeg: number
  // kg/s the loop pushes out as it expands; negative as it contracts
  readonly expansion: number
}

export type PressurizerReadout = {
  readonly pressure: number
  // Percent of the volume filled with water
  readonly pressurizerLevel: number
  // kW and percent of full spray at the last step
  readonly heaters: number
  readonly spray: number
  readonly pressurizerReliefValvesOpen: boolean
  readonly pressurizerSafetyValvesOpen: boolean
}

export function levelSetpoint(coolant: number): number {
  const part = Math.min(Math.max((coolant - LEVEL_FROM) / (LEVEL_TO - LEVEL_FROM), 0), 1)
  return LEVEL_LOW + part * (LEVEL_HIGH - LEVEL_LOW)
}

const waterVolume = ({ water, waterTemperature }: Vessel) =>
  water / atTemperature(waterTemperature).waterDensity

// The vessel with what follows from it: the saturation point of its steam bubble and its internal energy in kJ
type Settled = Vessel & { readonly bubble: SaturationPoint; readonly energy: number }

function evaluate(vessel: Vessel): Settled {
  const water = atTemperature(vessel.waterTemperature)
  const bubble = atSteamDensity(vessel.steam / (PRESSURIZER_VOLUME - vessel.water / water.waterDensity))
  const energy =
    vessel.water * water.waterEnthalpy -
    vessel.deficit +
    vessel.steam * bubble.steamEnthalpy -
    bubble.pressure * PRESSURIZER_VOLUME * BAR_M3
  return { ...vessel, bubble, energy }
}

// The water temperature that gives these masses this energy, by the secant method
function settle(masses: Vessel, energy: number): Settled {
  let last = evaluate(masses)
  let vessel = evaluate({ ...masses, waterTemperature: masses.waterTemperature + 0.01 })
  for (let i = 0; i < 20 && Math.abs(energy - vessel.energy) > 1e-3; i++) {
    const slope = (vessel.energy - last.energy) / (vessel.waterTemperature - last.waterTemperature)
    const waterTemperature = vessel.waterTemperature + (energy - vessel.energy) / slope
    last = vessel
    vessel = evaluate({ ...masses, waterTemperature })
  }
  return vessel
}

// kJ/K of the water
const heatCapacity = ({ water, waterTemperature }: Vessel) =>
  water * (atTemperature(waterTemperature + 1).waterEnthalpy - atTemperature(waterTemperature).waterEnthalpy)

// Steady at a pressure: water and steam at saturation, and no cold layer
function atRest(pressure: number, level: number): Vessel {
  const saturated = atPressure(pressure)
  const volume = (level / 100) * PRESSURIZER_VOLUME
  return {
    water: volume * saturated.waterDensity,
    steam: (PRESSURIZER_VOLUME - volume) * saturated.steamDensity,
    waterTemperature: saturated.temperature,
    layer: 0,
    deficit: 0,
  }
}

export function createPressurizer(pressure: number, coolant: number) {
  let vessel = evaluate(atRest(pressure, levelSetpoint(coolant)))
  let valves: Valves = { relief: false, safety: false }
  let backup = false
  let heaters = 0
  let spray = 0

  const currentPressure = () => vessel.bubble.pressure

  // What heaters, spray and valves do at this pressure; the valves act on their own, control or not
  const actOnPressure = ({ control, pumpRunning, setpoint }: PressurizerInput, pressure: number) => {
    const error = pressure - setpoint
    backup = control && backupOutput(error, backup)
    heaters = control ? proportionalOutput(error) * PROPORTIONAL_HEATERS + (backup ? BACKUP_HEATERS : 0) : 0
    spray = control && pumpRunning ? sprayOutput(error) : 0
    valves = valvesAt(pressure, valves)
  }

  return {
    pressure: currentPressure,
    // Returns the energy of the step in MJ: what came in, what left and the change of what is stored
    step: (input: PressurizerInput, dt: number): PlantState["energy"] => {
      const now = vessel.bubble
      actOnPressure(input, now.pressure)

      const water = atTemperature(vessel.waterTemperature)
      const cold = atTemperature(input.coldLeg)
      const evaporationHeat = now.steamEnthalpy - now.waterEnthalpy
      const sprayFlow = spray * SPRAY_FLOW * cold.waterDensity
      const loss =
        HEAT_LOSS *
        Math.min(Math.max((vessel.waterTemperature - SURROUNDINGS) / (LOSS_FULL_ABOVE - SURROUNDINGS), 0), 1)
      const discharge = dischargeFlow(valves)

      // Steam condensed by the spray it warms and on colder water; negative when water flashes. The heat loss comes
      // out of the water through the wetted wall, so it lowers the pressure as the water surface cools
      const superheat = vessel.waterTemperature - now.temperature
      const exchange =
        superheat > 0
          ? (-heatCapacity(vessel) * superheat) / FLASH_TIME_CONSTANT
          : -INTERFACE_CONDUCTANCE * superheat
      const condensed = (sprayFlow * (now.waterEnthalpy - cold.waterEnthalpy) + exchange) / evaporationHeat

      // The loop is closed, so the spray water goes back through the surge line with the level correction
      const target = (levelSetpoint(input.coolant) / 100) * PRESSURIZER_VOLUME * water.waterDensity
      const wanted = input.expansion + (target - vessel.water) / LEVEL_TIME_CONSTANT - sprayFlow
      const held = vessel.water + (sprayFlow + condensed) * dt
      const limit = (level: number) => {
        return ((level / 100) * PRESSURIZER_VOLUME * water.waterDensity - held) / dt
      }
      const surge = Math.min(Math.max(wanted, limit(LEVEL_MIN)), limit(LEVEL_MAX))

      // Water coming in joins the cold layer; water going out is taken from it first
      let { layer, deficit } = vessel
      let surgeEnthalpy = atTemperature(input.hotLeg).waterEnthalpy
      if (surge > 0) {
        layer += surge * dt
        deficit += surge * dt * (water.waterEnthalpy - surgeEnthalpy)
      } else {
        const part = layer > 0 ? Math.min((-surge * dt) / layer, 1) : 0
        surgeEnthalpy = water.waterEnthalpy - (surge < 0 ? (part * deficit) / (-surge * dt) : 0)
        layer -= part * layer
        deficit -= part * deficit
      }
      const unmixed = Math.exp(-dt / MIXING_TIME_CONSTANT)
      const flowHeat = sprayFlow * cold.waterEnthalpy + surge * surgeEnthalpy
      const gained = (heaters + Math.max(flowHeat, 0)) * dt
      const lost = (loss + discharge * now.steamEnthalpy + Math.max(-flowHeat, 0)) * dt

      const before = vessel.energy
      const masses = {
        water: held + surge * dt,
        steam: vessel.steam - (condensed + discharge) * dt,
        waterTemperature: vessel.waterTemperature,
        layer: layer * unmixed,
        deficit: deficit * unmixed,
      }
      vessel = settle(masses, before + gained - lost)
      return { added: gained / 1000, removed: lost / 1000, stored: (vessel.energy - before) / 1000 }
    },
    readout: (): PressurizerReadout => ({
      pressure: currentPressure(),
      pressurizerLevel: (waterVolume(vessel) / PRESSURIZER_VOLUME) * 100,
      heaters,
      spray: spray * 100,
      pressurizerReliefValvesOpen: valves.relief,
      pressurizerSafetyValvesOpen: valves.safety,
    }),
  }
}

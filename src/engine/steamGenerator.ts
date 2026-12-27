/**
 * The steam generator: the four as one, with water and saturated steam in a fixed volume (ADR 0013). Its pressure
 * follows from the heat arriving from the primary loop, the steam the valves take and the feedwater. The state is the
 * mass of water and steam together and the internal energy; the temperature at which both fit the volume and hold the
 * energy is solved at every step. The load is the steam flow with a lag, and sets the water mass and the programmed
 * level. The level is how far the water is from that mass, so it swells and shrinks with the load (ADR 0015).
 * Feedwater comes on two paths (ADR 0015). The main one is automatic: it replaces the steam taken and brings the water to
 * what the load asks, less what comes beside it, as far as the deaerator and the feed pumps can give it, with the enthalpy
 * the high pressure heater gives it. Beside it comes what is set by hand on the start-up feed pump, with its own enthalpy.
 */
import { BYPASS_SETPOINT } from "./bypass.ts"
import { FULL_LOAD_STEAM, feedwaterEnthalpy } from "./feedwater.ts"
import { atPressure, atTemperature } from "./saturation.ts"
import type { SaturationPoint } from "./saturation.ts"

const COUNT = 4
// MW/K from the coolant average to the water at full flow
const CONDUCTANCE = 150
// Part of the resistance that is the water film inside the tubes, which grows as the flow drops (A)
const FILM_SHARE = 0.3
// t of water per steam generator at full load (A) and at no load (A)
const MASS_FULL_LOAD = 45
const MASS_NO_LOAD = 55
// kg of water alone in all four at no load
export const WATER_NO_LOAD = COUNT * 1000 * MASS_NO_LOAD
// Seconds of lag of the load behind the steam flow (A)
const LOAD_TIME_CONSTANT = 10
// Percent of the narrow range: the programmed level without load, and from this part of full load up
const LEVEL_NO_LOAD = 33
const LEVEL_AT_LOAD = 44
const LEVEL_FULL_PROGRAM = 0.2
// t of water per steam generator for each percent of level (A)
const MASS_PER_PERCENT = 0.5
// Percent at which no feedwater enters (A)
const LEVEL_FULL = 100
// m³ of steam in the generators and lines, with the water of no load at the rated pressure (A)
const STEAM_VOLUME = 400
// m³ of water and steam together
const VOLUME = WATER_NO_LOAD / atPressure(BYPASS_SETPOINT).waterDensity + STEAM_VOLUME
// Seconds in which feedwater brings the water mass to what the load asks (A)
const MASS_TIME_CONSTANT = 60
// kJ per bar and m³
const BAR_M3 = 100

export type SteamGeneratorReadout = {
  // bar
  readonly steamPressure: number
  // kg/s leaving at the last step
  readonly steamFlow: number
  // kg/s of feedwater at the last step, from both paths, and of the main one alone
  readonly feedwaterFlow: number
  readonly feedPumpFlow: number
  // Percent of the narrow range, stopped at its ends, and the level that belongs to the load
  readonly steamGeneratorLevel: number
  readonly programmedLevel: number
  // kg: fed and steamed off since the start, and the water and steam held now
  readonly steamWater: { readonly fed: number; readonly steamed: number; readonly held: number }
}

const loadPart = (load: number) => Math.min(Math.max(load, 0), 1)

// MW/K at this fraction of full flow
export function steamGeneratorConductance(flow: number): number {
  return CONDUCTANCE / (1 - FILM_SHARE + FILM_SHARE * flow ** -0.8)
}

// t of water per steam generator at this load, as a part of full load
const massAt = (load: number) => MASS_NO_LOAD - loadPart(load) * (MASS_NO_LOAD - MASS_FULL_LOAD)

// kg of water in all four at this load
const waterAt = (load: number) => COUNT * 1000 * massAt(load)

export const programmedLevelAt = (load: number) =>
  LEVEL_NO_LOAD + (LEVEL_AT_LOAD - LEVEL_NO_LOAD) * Math.min(loadPart(load) / LEVEL_FULL_PROGRAM, 1)

// Percent of the narrow range with these t of water per steam generator at this load, stopped at 0 and 100
export function levelAt(mass: number, load: number): number {
  const level = programmedLevelAt(load) + (mass - massAt(load)) / MASS_PER_PERCENT
  return Math.min(Math.max(level, 0), LEVEL_FULL)
}

// The kg/s of feedwater that enter at this level, from whichever path
export const feedwaterAdmitted = (flow: number, level: number) => (level < LEVEL_FULL ? Math.max(flow, 0) : 0)

type Vessel = {
  readonly saturated: SaturationPoint
  // kg of the water alone
  readonly water: number
  // Internal energy in kJ of water and steam
  readonly energy: number
}

// This mass of water and steam in the volume at this temperature
function at(temperature: number, mass: number): Vessel {
  const saturated = atTemperature(temperature)
  const { waterDensity, steamDensity, waterEnthalpy, steamEnthalpy, pressure } = saturated
  const water = (mass / steamDensity - VOLUME) / (1 / steamDensity - 1 / waterDensity)
  const energy = water * waterEnthalpy + (mass - water) * steamEnthalpy - pressure * VOLUME * BAR_M3
  return { saturated, water, energy }
}

// The temperature at which this mass holds this energy, by the secant method from a guess
function settle(mass: number, energy: number, guess: number): Vessel {
  let last = at(guess, mass)
  let vessel = at(guess + 0.01, mass)
  for (let i = 0; i < 20 && Math.abs(energy - vessel.energy) > 1e-3; i++) {
    const slope = (vessel.energy - last.energy) / (vessel.saturated.temperature - last.saturated.temperature)
    const next = vessel.saturated.temperature + (energy - vessel.energy) / slope
    last = vessel
    vessel = at(next, mass)
  }
  return vessel
}

// Starts at rest at a temperature, with the steam that then leaves in kg/s
export function createSteamGenerator(start: number, leaving = 0) {
  const saturated = atTemperature(start)
  let load = leaving / FULL_LOAD_STEAM
  // kg of water and steam together
  let mass = waterAt(load) + (VOLUME - waterAt(load) / saturated.waterDensity) * saturated.steamDensity
  let vessel = at(start, mass)
  // kJ held: kept apart from what the solved temperature gives back, so that the solver's remainder cannot add up
  let energy = vessel.energy
  let steamFlow = leaving
  let feedwaterFlow = leaving
  let mainFlow = leaving
  let fed = 0
  let steamed = 0
  const level = () => levelAt(vessel.water / COUNT / 1000, load)

  return {
    temperature: () => vessel.saturated.temperature,
    pressure: () => vessel.saturated.pressure,
    // kg of the water alone, without the steam with it
    water: () => vessel.water,
    level,
    // The steam flow as a part of full load, with its lag
    load: () => load,
    // MJ held in water and steam
    heat: () => energy / 1000,
    // Takes the MW arriving, the kg/s of steam the valves take, the kg/s of main feedwater there is at most and its kJ/kg,
    // which without a heater is that of the curve, and the flow beside it with its kJ/kg; returns the energy that left with
    // steam, less what the feedwater brought, and the change of what is stored, both in MJ, and the kg/s of both paths
    step: (
      arriving: number,
      steam: number,
      dt: number,
      supply = Number.POSITIVE_INFINITY,
      enthalpy = feedwaterEnthalpy(steam),
      beside = { flow: 0, enthalpy: 0 },
    ) => {
      const { steamEnthalpy } = vessel.saturated
      steamFlow = steam
      load += (steam / FULL_LOAD_STEAM - load) * (dt / LOAD_TIME_CONSTANT)
      const wanted = steam + (waterAt(load) - vessel.water) / MASS_TIME_CONSTANT
      const full = level()
      const besideFlow = feedwaterAdmitted(beside.flow, full)
      mainFlow = feedwaterAdmitted(Math.min(wanted - besideFlow, supply), full)
      feedwaterFlow = mainFlow + besideFlow
      const brought = mainFlow * enthalpy + besideFlow * beside.enthalpy
      const carried = (steamFlow * steamEnthalpy - brought) * dt
      const before = energy
      mass += (feedwaterFlow - steamFlow) * dt
      fed += feedwaterFlow * dt
      steamed += steamFlow * dt
      energy += arriving * 1000 * dt - carried
      vessel = settle(mass, energy, vessel.saturated.temperature)
      const flows = { feedPumps: mainFlow, startUp: besideFlow }
      return { removed: carried / 1000, stored: (energy - before) / 1000, ...flows }
    },
    readout: (): SteamGeneratorReadout => ({
      steamPressure: vessel.saturated.pressure,
      steamFlow,
      feedwaterFlow,
      feedPumpFlow: mainFlow,
      steamGeneratorLevel: level(),
      programmedLevel: programmedLevelAt(load),
      steamWater: { fed, steamed, held: mass },
    }),
  }
}

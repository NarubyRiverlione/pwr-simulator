/**
 * The steam generator: the four as one water mass at boiling temperature (ADR 0003, 0006). No steam leaves until
 * working pressure; then steam is taken to hold that pressure and feedwater matches it. The working pressure falls with
 * the load, which is the heat arriving from the primary loop.
 */
import { atPressure, atTemperature, atWaterEnthalpy } from "./saturation.ts"
import { liquid } from "./water/index.ts"
import type { State } from "./water/index.ts"

const COUNT = 4
// MW/K from the coolant average to the water at full flow
const CONDUCTANCE = 150
// Part of the resistance that is the water film inside the tubes, which grows as the flow drops (A)
const FILM_SHARE = 0.3
// t of water per steam generator at full load (A) and at no load (A)
const MASS_FULL_LOAD = 45
const MASS_NO_LOAD = 55
// MW arriving at full power: the core's 3411 and the pumps' 14
const FULL_LOAD = 3425
// bar
const PRESSURE_NO_LOAD = 76
const PRESSURE_FULL_LOAD = 70
// Seconds in which a temperature above the working one is taken down (A)
const PRESSURE_TIME_CONSTANT = 10
// Seconds in which feedwater brings the water mass to what the load asks (A)
const MASS_TIME_CONSTANT = 60
// kJ/kg of the feedwater at 227 °C (A)
const FEEDWATER_ENTHALPY = (liquid(227, PRESSURE_FULL_LOAD) as State).enthalpy

export type SteamGeneratorReadout = {
  // bar
  readonly steamPressure: number
  // kg/s leaving at the last step
  readonly steamFlow: number
}

const loadPart = (heat: number) => Math.min(Math.max(heat / FULL_LOAD, 0), 1)

// °C at which the water is held for this much heat arriving, MW
export function workingTemperature(heat: number): number {
  const pressure = PRESSURE_NO_LOAD - loadPart(heat) * (PRESSURE_NO_LOAD - PRESSURE_FULL_LOAD)
  return atPressure(pressure).temperature
}

// MW/K at this fraction of full flow
export function steamGeneratorConductance(flow: number): number {
  return CONDUCTANCE / (1 - FILM_SHARE + FILM_SHARE * flow ** -0.8)
}

// kg of water in all four at this load
const massAt = (heat: number) =>
  COUNT * 1000 * (MASS_NO_LOAD - loadPart(heat) * (MASS_NO_LOAD - MASS_FULL_LOAD))

// Starts at rest at a temperature, with the heat that then arrives
export function createSteamGenerator(start: number, heat: number) {
  let temperature = start
  let mass = massAt(heat)
  let steamFlow = 0

  return {
    temperature: () => temperature,
    // Takes the MW arriving; returns the energy that left with steam and the change of what is stored, both in MJ
    step: (arriving: number, dt: number): { removed: number; stored: number } => {
      const held = workingTemperature(arriving)
      const before = mass * atTemperature(temperature).waterEnthalpy
      const heated = before + arriving * 1000 * dt
      const free = atWaterEnthalpy(heated / mass).temperature
      let feed = 0
      steamFlow = 0
      let after = heated
      if (free <= held) temperature = free
      else {
        const next = mass + (massAt(arriving) - mass) * (1 - Math.exp(-dt / MASS_TIME_CONSTANT))
        const settling = held + Math.max(temperature - held, 0) * Math.exp(-dt / PRESSURE_TIME_CONSTANT)
        const steam = atTemperature(settling).steamEnthalpy
        const spare =
          heated + (next - mass) * FEEDWATER_ENTHALPY - next * atTemperature(settling).waterEnthalpy
        steamFlow = Math.max(spare / (dt * (steam - FEEDWATER_ENTHALPY)), 0)
        feed = steamFlow + (next - mass) / dt
        after = heated + (feed * FEEDWATER_ENTHALPY - steamFlow * steam) * dt
        mass = next
        temperature = atWaterEnthalpy(after / mass).temperature
      }
      const carried = steamFlow === 0 && feed === 0 ? 0 : (heated - after) / 1000
      return { removed: carried, stored: (mass * atTemperature(temperature).waterEnthalpy - before) / 1000 }
    },
    readout: (): SteamGeneratorReadout => ({
      steamPressure: atTemperature(temperature).pressure,
      steamFlow,
    }),
  }
}

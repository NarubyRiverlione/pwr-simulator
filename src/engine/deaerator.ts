/**
 * The deaerator, the tank between the condensate pumps and the feedwater, with the valve that lets the condensate in
 * (ADR 0015). Water is kept as mass with one temperature, mixed from what comes in. In a step it arrives, is heated and
 * then leaves. The heating, switched on or off, holds 105 °C at low load, and above that the temperature of an extraction
 * pressure in proportion to the load; it never cools. It gives at most HEATING_MARGIN, and above the low load also what
 * the condensate coming in takes. The pressure is that at which the water boils, and atmospheric below 100 °C. A full tank takes only what is drawn from it, and an empty one gives the feedwater no more
 * than comes in. In automatic the valve passes what is drawn, opened further below the normal level and less above it,
 * so that the level is held at every load. The heat of the water is its mass times WATER_HEAT and its temperature.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { CONDENSATE_DENSITY, WATER_HEAT } from "./hotwell.ts"
import type { ValveSwitch } from "./hotwell.ts"
import { atPressure, atTemperature } from "./saturation.ts"
import { saturationPressure } from "./water/index.ts"

// m³ at 100 % (A)
export const DEAERATOR_VOLUME = 500 // (A)
// Percent the tank starts at, and the valve holds in automatic
const NORMAL_LEVEL = 50
// kg/s of the valve fully open: a fifth more than full load, so that a low tank fills again also there (A)
export const DEAERATOR_VALVE_FLOW = 1.2 * FULL_LOAD_STEAM // (A)
// Percent of level for the whole flow of the valve: narrow, so that the level stays close, and slow enough to be steady (A)
const VALVE_BAND = 10 // (A)
// °C the heating holds at low load (A)
const LOW_LOAD_TEMPERATURE = 105 // (A)
// bar of the extraction steam at full load: that at which water boils at 165 °C, about 7 bar (A)
const FULL_LOAD_EXTRACTION = saturationPressure(165) // (A)
// MW of the heating at low load, and above it on top of what the condensate coming in takes (A)
const HEATING_MARGIN = 100 // (A)
// bar: the pressure of a tank whose water is below boiling (A)
const ATMOSPHERE = 1.013 // (A)

// °C the heating holds at this load, as a part of full load
export const deaeratorTarget = (load: number) =>
  Math.max(atPressure(FULL_LOAD_EXTRACTION * Math.max(load, 0)).temperature, LOW_LOAD_TEMPERATURE)

// MW that warm this flow in kg/s from one temperature to another, none where it is warm enough
export const warming = (flow: number, from: number, to: number) =>
  (flow * WATER_HEAT * Math.max(to - from, 0)) / 1000

export type DeaeratorReadout = {
  // Percent of the tank
  readonly deaeratorLevel: number
  // kg held
  readonly deaeratorWater: number
  // kg/s through the valve at the last step
  readonly deaeratorFlow: number
  readonly deaeratorSwitch: ValveSwitch
  // °C of the water and bar above it
  readonly deaeratorTemperature: number
  readonly deaeratorPressure: number
  readonly deaeratorHeating: boolean
}

const CAPACITY = DEAERATOR_VOLUME * CONDENSATE_DENSITY

type Start = { readonly mass?: number; readonly heating?: boolean }

// Takes the °C of the water at the start, its kg where that is not the normal level, and whether the heating is on
export function createDeaerator(temperature: number, start: Start = {}) {
  let mass = start.mass ?? (NORMAL_LEVEL / 100) * CAPACITY
  let heating = start.heating ?? false
  let water = temperature
  let flow = 0
  let position: ValveSwitch = "auto"

  const level = () => (mass / CAPACITY) * 100
  // Part open, 0 to 1, while this many kg/s are drawn
  const opening = (drawn: number) => {
    if (position !== "auto") return position === "open" ? 1 : 0
    return Math.min(Math.max(drawn / DEAERATOR_VALVE_FLOW + (NORMAL_LEVEL - level()) / VALVE_BAND, 0), 1)
  }

  // Warms this mass for dt seconds at this load, with these kg/s of condensate at this °C coming in; returns the MW
  const heat = (total: number, inflow: number, at: number, load: number, dt: number) => {
    if (!heating || total <= 0) return 0
    const target = deaeratorTarget(load)
    const most = HEATING_MARGIN + (target > LOW_LOAD_TEMPERATURE ? warming(inflow, at, target) : 0)
    const given = Math.min(warming(total, water, target) / dt, most)
    water += (given * 1000 * dt) / (total * WATER_HEAT)
    return given
  }

  return {
    // kg/s the feedwater can draw in this step, with these kg/s of condensate to be had
    available: (supply: number, dt: number) =>
      mass / dt + (position === "shut" ? 0 : Math.min(supply, DEAERATOR_VALVE_FLOW)),
    // kg/s the valve lets in, with these kg/s drawn and these to be had
    admits: (drawn: number, supply: number, dt: number) => {
      const room = (CAPACITY - mass) / dt + drawn
      return Math.max(Math.min(opening(drawn) * DEAERATOR_VALVE_FLOW, supply, room), 0)
    },
    // Takes the kg/s let in and their °C, the kg/s drawn and the load as a part of full load, over dt seconds; returns the
    // MW of the heating
    step: (inflow: number, at: number, drawn: number, dt: number, load = 0) => {
      const total = mass + inflow * dt
      if (total > 0) water = (mass * water + inflow * dt * at) / total
      const given = heat(total, inflow, at, load, dt)
      // Rounding must not leave a trace below nothing
      mass = Math.max(total - drawn * dt, 0)
      flow = inflow
      return given
    },
    // MJ held in the water, from 0 °C
    heat: () => (mass * WATER_HEAT * water) / 1000,
    temperature: () => water,
    level,
    position: () => position,
    heatingOn: () => heating,
    switchHeating: (on: boolean) => {
      heating = on
    },
    switchValve: (next: ValveSwitch) => {
      position = next
    },
    readout: (): DeaeratorReadout => ({
      deaeratorLevel: level(),
      deaeratorWater: mass,
      deaeratorFlow: flow,
      deaeratorSwitch: position,
      deaeratorTemperature: water,
      deaeratorPressure: Math.max(atTemperature(water).pressure, ATMOSPHERE),
      deaeratorHeating: heating,
    }),
  }
}

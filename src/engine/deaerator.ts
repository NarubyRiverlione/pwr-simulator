/**
 * The deaerator, the tank between the condensate pumps and the feedwater, with the valve that lets the condensate in
 * (ADR 0015, ADR 0023). Water is kept as mass with one temperature, mixed from what comes in: the condensate, the
 * drains of the high pressure heater and of the moisture separator, and steam of the high pressure exhaust. In a step
 * it arrives, is heated and then leaves. With the turbine loaded that steam brings the tank to the temperature of its
 * extraction pressure, in proportion to the turbine flow. Below that the heating switch gives heat from outside, up to
 * 105 °C. The higher pressure wins, so the one takes over from the other by itself. Nothing cools the tank. The pressure
 * is that at which the water boils, and atmospheric below 100 °C. A full tank takes only what is drawn from it and passes the
 * rest of the drains back to the hotwell, and an empty one gives the feedwater no more than comes in. In automatic the
 * valve passes what is drawn less the drains, opened further below the normal level and less above it, so that the level
 * is held at every load. The heat of the water is its mass times WATER_HEAT and its temperature.
 */
import { FULL_LOAD_STEAM, saturationAt } from "./feedwater.ts"
import { CONDENSATE_DENSITY, WATER_HEAT } from "./hotwell.ts"
import type { ValveSwitch } from "./hotwell.ts"
import { atTemperature } from "./saturation.ts"
import { DEAERATOR_EXTRACTION, extractionPressure } from "./turbine.ts"

// m³ at 100 % (A)
export const DEAERATOR_VOLUME = 500 // (A)
// Percent the tank starts at, and the valve holds in automatic
export const DEAERATOR_NORMAL_LEVEL = 50
// kg/s of the valve fully open: a fifth more than full load, so that a low tank fills again also there (A)
export const DEAERATOR_VALVE_FLOW = 1.2 * FULL_LOAD_STEAM // (A)
// Percent of level for the whole flow of the valve: narrow, so that the level stays close, and slow enough to be steady (A)
const VALVE_BAND = 10 // (A)
// °C the heating from outside holds (A)
export const OUTSIDE_TEMPERATURE = 105 // (A)
// °C the steam of the turbine has to reach to flow in, with the heating from outside off: that of the atmosphere
const BOILING = 100
// K above the temperature from where the turbine steam takes over, over which it comes to its full share (A)
const HANDOVER_BAND = 5 // (A)
// Seconds in which the steam makes up what the tank is below its temperature (A)
const CATCH_UP_SECONDS = 30 // (A)
// MW of the heating on top of what the condensate coming in takes (A)
const HEATING_MARGIN = 100 // (A)
// bar: the pressure of a tank whose water is below boiling (A)
const ATMOSPHERE = 1.013 // (A)

// °C at which water boils at the extraction pressure of the deaerator at this turbine flow in kg/s
export const extractionTemperature = (flow: number) =>
  saturationAt(extractionPressure(DEAERATOR_EXTRACTION, flow))

// Part of the heat that the turbine steam gives: it flows in once its pressure is above that of the tank
const share = (flow: number, heating: boolean) => {
  const above = extractionTemperature(flow) - (heating ? OUTSIDE_TEMPERATURE : BOILING)
  return Math.min(Math.max(above / HANDOVER_BAND, 0), 1)
}

export type HeatingSource = "extraction" | "outside" | "none"

// MW that warm this flow in kg/s from one temperature to another, none where it is warm enough
export const warming = (flow: number, from: number, to: number) =>
  (flow * WATER_HEAT * Math.max(to - from, 0)) / 1000

// Water that comes in beside the condensate: kg/s, and the kW that it brings above water of 0 °C
export type Drains = { readonly flow: number; readonly power: number }

export const NO_DRAINS: Drains = { flow: 0, power: 0 }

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
  // What warms it now
  readonly deaeratorHeatingSource: HeatingSource
}

const CAPACITY = DEAERATOR_VOLUME * CONDENSATE_DENSITY

// kg/s through the valve and through the turbine, for a tank that starts with the turbine on load
type Start = {
  readonly mass?: number
  readonly heating?: boolean
  readonly flow?: number
  readonly turbine?: number
}

// Takes the °C of the water at the start, its kg where that is not the normal level, whether the heating is on, and the
// flows of a turbine on load
export function createDeaerator(temperature: number, start: Start = {}) {
  let mass = start.mass ?? (DEAERATOR_NORMAL_LEVEL / 100) * CAPACITY
  let heating = start.heating ?? false
  let water = temperature
  let flow = start.flow ?? 0
  let position: ValveSwitch = "auto"

  const level = () => (mass / CAPACITY) * 100
  // kg/s of turbine steam at the last step
  let turbine = start.turbine ?? 0
  // Part open, 0 to 1, while this many kg/s are drawn that the drains do not bring
  const opening = (drawn: number) => {
    if (position !== "auto") return position === "open" ? 1 : 0
    return Math.min(
      Math.max(drawn / DEAERATOR_VALVE_FLOW + (DEAERATOR_NORMAL_LEVEL - level()) / VALVE_BAND, 0),
      1,
    )
  }

  // Warms this mass for dt seconds from outside, with these kg/s of condensate at this °C coming in; returns the MW
  const heat = (total: number, inflow: number, at: number, dt: number) => {
    if (!heating || total <= 0) return 0
    const most = HEATING_MARGIN + warming(inflow, at, OUTSIDE_TEMPERATURE)
    const given = Math.min(warming(total, water, OUTSIDE_TEMPERATURE) / dt, most)
    water += (given * 1000 * dt) / (total * WATER_HEAT)
    return given
  }

  const source = (): HeatingSource => {
    if (share(turbine, heating) > 0) return "extraction"
    return heating ? "outside" : "none"
  }

  return {
    // kg/s the feedwater can draw in this step, with these kg/s of condensate and of drains to be had
    available: (supply: number, dt: number, drains = 0) =>
      mass / dt + drains + (position === "shut" ? 0 : Math.min(supply, DEAERATOR_VALVE_FLOW)),
    // kg/s the valve lets in, with these kg/s drawn, to be had and draining in
    admits: (drawn: number, supply: number, dt: number, drains = 0) => {
      const room = (CAPACITY - mass) / dt + drawn - drains
      return Math.max(Math.min(opening(drawn - drains) * DEAERATOR_VALVE_FLOW, supply, room), 0)
    },
    // kg/s of drains that a full tank cannot take, with these kg/s let in and drawn
    overflow: (inflow: number, drains: number, drawn: number, dt: number) =>
      Math.max((mass - CAPACITY) / dt + inflow + drains - drawn, 0),
    // Takes the kg/s let in and their °C, the kg/s drawn, the drains with the turbine steam among them, and the kg/s
    // of the turbine, over dt seconds; returns the MW of the heating from outside
    step: (inflow: number, at: number, drawn: number, dt: number, drains = NO_DRAINS, flowing = 0) => {
      turbine = flowing
      const total = mass + (inflow + drains.flow) * dt
      if (total > 0) water = (mass * water + inflow * dt * at + (drains.power * dt) / WATER_HEAT) / total
      const given = heat(total, inflow, at, dt)
      // Rounding must not leave a trace below nothing
      mass = Math.max(total - drawn * dt, 0)
      flow = inflow
      return given
    },
    // kg/s of turbine steam of this enthalpy in kJ/kg that the tank asks for, with these kg/s of condensate at this °C
    // coming in and these drains beside the steam
    steamDemand: (flowing: number, enthalpy: number, inflow: number, at: number, drains: Drains) => {
      const part = share(flowing, heating)
      if (part === 0) return 0
      const target = extractionTemperature(flowing)
      // kW to bring what comes in, and what is held, to that temperature
      const wanted =
        inflow * WATER_HEAT * (target - at) +
        (drains.flow * WATER_HEAT * target - drains.power) +
        (mass * WATER_HEAT * (target - water)) / CATCH_UP_SECONDS
      const most = 1000 * (HEATING_MARGIN + warming(inflow, at, target))
      return (part * Math.min(Math.max(wanted, 0), most)) / (enthalpy - WATER_HEAT * target)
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
      deaeratorHeatingSource: source(),
    }),
  }
}

/**
 * The deaerator, the tank between the condensate pumps and the feedwater, with the valve that lets the condensate in
 * (ADR 0015). Water is kept as mass with one temperature, mixed from what comes in; nothing heats it yet. In a step it
 * arrives before it leaves. A full tank takes only what is drawn from it, and an empty one gives the feedwater no more
 * than comes in. In automatic the valve passes what is drawn, opened further below the normal level and less above it,
 * so that the level is held at every load. The heat of the water is its mass times WATER_HEAT and its temperature.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { CONDENSATE_DENSITY, WATER_HEAT } from "./hotwell.ts"
import type { ValveSwitch } from "./hotwell.ts"

// m³ at 100 % (A)
export const DEAERATOR_VOLUME = 500 // (A)
// Percent the tank starts at, and the valve holds in automatic
const NORMAL_LEVEL = 50
// kg/s of the valve fully open: a fifth more than full load, so that a low tank fills again also there (A)
export const DEAERATOR_VALVE_FLOW = 1.2 * FULL_LOAD_STEAM // (A)
// Percent of level for the whole flow of the valve: narrow, so that the level stays close, and slow enough to be steady (A)
const VALVE_BAND = 10 // (A)

export type DeaeratorReadout = {
  // Percent of the tank
  readonly deaeratorLevel: number
  // kg held
  readonly deaeratorWater: number
  // kg/s through the valve at the last step
  readonly deaeratorFlow: number
  readonly deaeratorSwitch: ValveSwitch
}

const CAPACITY = DEAERATOR_VOLUME * CONDENSATE_DENSITY

// Takes the °C of the water at the start, and its kg where that is not the normal level
export function createDeaerator(temperature: number, start = (NORMAL_LEVEL / 100) * CAPACITY) {
  let mass = start
  let water = temperature
  let flow = 0
  let position: ValveSwitch = "auto"

  const level = () => (mass / CAPACITY) * 100
  // Part open, 0 to 1, while this many kg/s are drawn
  const opening = (drawn: number) => {
    if (position !== "auto") return position === "open" ? 1 : 0
    return Math.min(Math.max(drawn / DEAERATOR_VALVE_FLOW + (NORMAL_LEVEL - level()) / VALVE_BAND, 0), 1)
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
    // Takes the kg/s let in and their °C, and the kg/s drawn, over dt seconds
    step: (inflow: number, at: number, drawn: number, dt: number) => {
      const total = mass + inflow * dt
      if (total > 0) water = (mass * water + inflow * dt * at) / total
      // Rounding must not leave a trace below nothing
      mass = Math.max(total - drawn * dt, 0)
      flow = inflow
    },
    // MJ held in the water, from 0 °C
    heat: () => (mass * WATER_HEAT * water) / 1000,
    temperature: () => water,
    level,
    position: () => position,
    switchValve: (next: ValveSwitch) => {
      position = next
    },
    readout: (): DeaeratorReadout => ({
      deaeratorLevel: level(),
      deaeratorWater: mass,
      deaeratorFlow: flow,
      deaeratorSwitch: position,
    }),
  }
}

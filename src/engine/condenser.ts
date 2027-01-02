/**
 * The condenser and its four cooling water pumps (ADR 0014). The bypass steam condenses at once: its temperature, and
 * with it the pressure, follows from the steam that arrives with its full enthalpy, the sea and the cooling water flow.
 * The sea takes that enthalpy less what the condensate keeps, also while the condenser is held at the temperature of
 * warmer hotwell water. Without cooling water the heat of the steam that still arrives is taken nowhere, a
 * simplification that the balance of the secondary side names. The pressure cannot go below that of the water in the
 * hotwell (hotwell.ts). Without cooling water nothing condenses, and the condenser stays at the temperature of that
 * water. The condenser pressure is that of the steam with that of the air on top (vacuum.ts); the temperature is the
 * saturation temperature of the steam alone.
 */
import { WATER_HEAT } from "./hotwell.ts"
import { createVacuum } from "./vacuum.ts"
import type { VacuumSwitch } from "./vacuum.ts"
import { saturationPressure } from "./water/index.ts"

export const COOLING_PUMP_COUNT = 4
// m³/s with all four pumps (A)
export const COOLING_WATER_FLOW = 51.5 // (A)
// °C of the sea, the mean over the year
export const SEA_TEMPERATURE = 12
// MW/K that the sea water takes up per kelvin at full flow, in proportion to the flow
const CAPACITY_FLOW = 211
// MW/K at full flow, with the square root of the flow below that
const CONDUCTANCE = 239
const MBAR_PER_BAR = 1000
// mbar at full load with the cooling water and vacuum pumps as they start there, the air included
export const CONDENSER_DESIGN_PRESSURE = 43

export type CondenserReadout = {
  // mbar absolute and °C
  readonly condenserPressure: number
  readonly condenserTemperature: number
  readonly coolingWaterPumps: readonly boolean[]
  // m³/s
  readonly coolingWaterFlow: number
  // Whether each vacuum pump runs, and where its switch is
  readonly vacuumPumps: readonly boolean[]
  readonly vacuumSwitches: readonly VacuumSwitch[]
}

// Pumps are numbered from 0
const isPump = (pump: number) => Number.isInteger(pump) && pump >= 0 && pump < COOLING_PUMP_COUNT

// The bypass steam arriving: kg/s and kJ/kg
export type Arriving = { readonly flow: number; readonly enthalpy: number }

// °C at which this steam condenses, with this part of the full cooling water flow, above 0. The sea takes up per kelvin
// above it what the steam gives off on the way to water of that temperature
export function condensingTemperature({ flow, enthalpy }: Arriving, cooling: number): number {
  const capacity = CAPACITY_FLOW * cooling
  const effectiveness = 1 - Math.exp((-CONDUCTANCE * Math.sqrt(cooling)) / capacity)
  const taken = effectiveness * capacity
  return (SEA_TEMPERATURE * taken + (flow * enthalpy) / 1000) / (taken + (flow * WATER_HEAT) / 1000)
}

type Air = { readonly switches: readonly VacuumSwitch[]; readonly record?: (text: string) => void }

// Takes the running pumps and the steam arriving at the start. Without vacuum pumps there is no air at the start
export function createCondenser(start: readonly boolean[], first: Arriving, air?: Air) {
  const pumps = [...start]
  const running = () => pumps.filter(Boolean).length
  const part = () => running() / COOLING_PUMP_COUNT
  let steam = first
  let water = SEA_TEMPERATURE

  const condensing = () => steam.flow > 0 && running() > 0
  // Never below the warmer of the sea, which the condensing temperature holds to, and the water in the hotwell
  const temperature = () => (condensing() ? Math.max(condensingTemperature(steam, part()), water) : water)
  // mbar
  const steamPressure = () => saturationPressure(temperature()) * MBAR_PER_BAR
  const side = () => ({ temperature: temperature(), steam: steamPressure() })
  const vacuum = createVacuum(air?.switches, side(), air?.record)
  // mbar, of the steam with the air on top
  const pressure = () => steamPressure() + vacuum.airPressure(temperature())

  return {
    // dt in seconds, the °C of the water in the hotwell, and whether the turbine glands are sealed
    step: (next: Arriving, dt = 0, hotwell = SEA_TEMPERATURE, sealed = true) => {
      steam = next
      water = Math.max(hotwell, SEA_TEMPERATURE)
      vacuum.step(dt, side(), sealed)
    },
    switchVacuumPump: vacuum.switchPump,
    vacuumSwitch: vacuum.position,
    switchPump: (pump: number, on: boolean): string | null => {
      if (!isPump(pump)) return `No cooling water pump ${pump + 1}`
      pumps[pump] = on
      return null
    },
    running: (pump: number) => pumps[pump] === true,
    // Whether any cooling water pump runs
    cooled: () => running() > 0,
    pressure,
    temperature,
    // MW the arriving steam gives off: its enthalpy less what the condensate keeps. The cooling water takes it; without
    // cooling water nothing does
    condensingHeat: () => {
      const heat = (steam.flow * (steam.enthalpy - WATER_HEAT * temperature())) / 1000
      return running() > 0 ? { coolingWater: heat, uncooled: 0 } : { coolingWater: 0, uncooled: heat }
    },
    readout: (): CondenserReadout => ({
      condenserPressure: pressure(),
      condenserTemperature: temperature(),
      coolingWaterPumps: [...pumps],
      coolingWaterFlow: part() * COOLING_WATER_FLOW,
      vacuumPumps: vacuum.running(),
      vacuumSwitches: vacuum.switches(),
    }),
  }
}

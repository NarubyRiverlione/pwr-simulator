/**
 * The turbine trip, the speed control and the one turbine valve (ADR 0021). The operator resets the turbine and picks a
 * speed; the control ramps to it and holds it by the valve. There is no valve by hand. It works out the power that the
 * rotor takes, its losses and what the ramp puts into it, and opens the valve for the steam that carries that power. A
 * trip shuts the valve at once and clears the speed. The isolation valves are before the turbine valve; the control
 * does not see them, so behind shut ones it opens further and further.
 */
import { approach } from "./approach.ts"
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { rotorEnergyAt, rotorLossesAt } from "./rotor.ts"
import { saturatedSteam } from "./steamTable.ts"
import { expandTurbine } from "./turbine.ts"
import { GEAR_SPEED } from "./turningGear.ts"

// rpm that the operator can pick
export const TURBINE_SPEEDS = [500, 1500, 3000] as const
export type TurbineSpeed = (typeof TURBINE_SPEEDS)[number]

// rpm each second: 300 rpm each minute
const RAMP = 300 / 60 // (A)
// Seconds in which the control makes up what the rotor is off
const CORRECTION_SECONDS = 5 // (A)
// bar at which the fully open valve passes the steam of full load
const VALVE_RATED_PRESSURE = 70 // (A)
// bar, where the steam table begins
const LOWEST_PRESSURE = 0.0062
const MBAR_PER_BAR = 1000

// kg/s through the valve at this opening, 0 to 1, and steam pressure in bar
export const turbineValveFlow = (opening: number, pressure: number) =>
  (opening * FULL_LOAD_STEAM * pressure) / VALVE_RATED_PRESSURE

// The steam at the valve: bar behind the steam generators, mbar in the condenser, and how open the isolation valves are
export type TurbineInlet = {
  readonly pressure: number
  readonly condenserPressure: number
  readonly isolation: number
}

// kg/s through the turbine, and kJ each kg gives to the shaft
export type TurbineSteam = { readonly flow: number; readonly drop: number }

export const NO_TURBINE_STEAM: TurbineSteam = { flow: 0, drop: 0 }

export type SpeedControlReadout = {
  readonly turbineTripped: boolean
  // rpm picked, or null
  readonly turbineSpeedSetting: TurbineSpeed | null
  // Percent open
  readonly turbineValveOpening: number
  // kg/s
  readonly turbineSteamFlow: number
}

// kJ/kg between the inlet and the exhaust at this flow; 0 with no pressure to expand from
function enthalpyDrop(pressure: number, condenserPressure: number, flow: number): number {
  const back = Math.max(condenserPressure / MBAR_PER_BAR, LOWEST_PRESSURE)
  if (!(pressure > back)) return 0
  const inlet = saturatedSteam(pressure)
  return inlet.enthalpy - expandTurbine(inlet, flow, back).exhaust.enthalpy
}

// Takes the speed of the rotor as it is by now, and where it logs what was switched. A turbine starts tripped
export function createSpeedControl(
  rotorSpeed: () => number,
  record: (text: string) => void = () => undefined,
) {
  let tripped = true
  let setting: TurbineSpeed | null = null
  // rpm that the ramp has reached
  let reference = 0
  let opening = 0
  let steam = NO_TURBINE_STEAM

  const shut = () => {
    opening = 0
    steam = NO_TURBINE_STEAM
  }

  // MW that takes the rotor along the ramp
  const wanted = (chosen: TurbineSpeed, dt: number) => {
    const speed = rotorSpeed()
    const next = approach(reference, chosen, RAMP * dt)
    const ramp = (rotorEnergyAt(next) - rotorEnergyAt(reference)) / dt
    const off = (rotorEnergyAt(reference) - rotorEnergyAt(speed)) / CORRECTION_SECONDS
    reference = next
    return Math.max(rotorLossesAt(speed) + ramp + off, 0)
  }

  // Sets the valve for one step
  const move = (
    chosen: TurbineSpeed,
    dt: number,
    { pressure, condenserPressure, isolation }: TurbineInlet,
  ) => {
    const power = wanted(chosen, dt)
    const drop = enthalpyDrop(pressure, condenserPressure, steam.flow)
    const full = drop > 0 ? (turbineValveFlow(1, pressure) * drop) / 1000 : 0
    // With no steam to work with the valve opens as far as it goes
    opening = full > 0 ? Math.min(power / full, 1) : Number(power > 0)
    const flow = drop > 0 ? isolation * turbineValveFlow(opening, pressure) : 0
    steam = { flow, drop: enthalpyDrop(pressure, condenserPressure, flow) }
  }

  return {
    trip: (): null => {
      if (tripped) return null
      tripped = true
      setting = null
      shut()
      record("Turbine tripped by hand")
      return null
    },
    // Answers with a refusal reason, or null when accepted
    reset: (): string | null => {
      if (!tripped) return null
      if (rotorSpeed() < GEAR_SPEED) return "Turbine reset refused: rotor not on turning gear"
      tripped = false
      record("Turbine reset")
      return null
    },
    choose: (speed: TurbineSpeed): string | null => {
      if (tripped) return "Turbine speed refused: turbine tripped"
      if (!TURBINE_SPEEDS.includes(speed)) return `No turbine speed ${speed}`
      if (speed === setting) return null
      setting = speed
      reference = rotorSpeed()
      record(`Turbine speed set to ${speed} rpm`)
      return null
    },
    // Takes the steam at the valve, and answers with what goes through the turbine in this step
    step: (dt: number, inlet: TurbineInlet): TurbineSteam => {
      if (setting !== null) move(setting, dt, inlet)
      return steam
    },
    // MW on the shaft at the last step
    power: (): number => (steam.flow * steam.drop) / 1000,
    readout: (): SpeedControlReadout => ({
      turbineTripped: tripped,
      turbineSpeedSetting: setting,
      turbineValveOpening: opening * 100,
      turbineSteamFlow: steam.flow,
    }),
  }
}

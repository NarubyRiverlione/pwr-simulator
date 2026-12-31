/**
 * The turbine trip, the speed control and the one turbine valve (ADR 0021). The operator resets the turbine and picks a
 * speed or the overspeed test; the control ramps to it and holds it by the valve. On top of 3000 rpm it takes the speed trim
 * of the operator, for synchronising (ADR 0022), and at that setting it holds the speed offset of the session besides, as no turbine matches
 * the grid exactly. There is no valve by hand. It works out the power that the
 * rotor takes, its losses and what the ramp puts into it, and opens the valve for the steam that carries that power. A
 * trip, by hand or by a protection, shuts the valve at once, clears the speed and keeps its cause until RESET, which is
 * refused while a cause stands. The isolation valves are before the turbine valve; the control
 * does not see them, so behind shut ones it opens further and further. With the generator on the grid no speed can be
 * picked, and the valve passes the flow that the load control asks for, as far as the steam pressure lets it (ADR 0022).
 */
import { approach } from "./approach.ts"
import { FULL_LOAD_TURBINE_STEAM } from "./feedwater.ts"
import type { TurbineTripCause } from "./protection/turbineTrips.ts"
import { rotorEnergyAt, rotorLossesAt } from "./rotor.ts"
import { saturatedSteam } from "./steamTable.ts"
import { expandTurbine, NO_BLEED, type Bleed } from "./turbine.ts"
import { GEAR_SPEED } from "./turningGear.ts"

// rpm that the operator can pick
export const TURBINE_SPEEDS = [500, 1500, 3000] as const
export type TurbineSpeed = (typeof TURBINE_SPEEDS)[number]
// A speed, or the ramp that goes on until the overspeed trip
export type TurbineSetting = TurbineSpeed | "overspeed"

// rpm each second: 300 rpm each minute
const RAMP = 300 / 60 // (A)
// Seconds in which the control makes up what the rotor is off
const CORRECTION_SECONDS = 5 // (A)
// rpm from which the overspeed test is accepted, and how far off it the rotor may be
const TEST_FROM = 3000
// rpm the control takes over at when the breaker opens
const RATED = 3000
const TEST_WITHIN = 5 // (A)
// rpm the speed trim goes either way from 3000, a press for each rpm
const MOST_TRIM = 5 // (A)
// bar at which the fully open valve passes the steam of full load
const VALVE_RATED_PRESSURE = 70 // (A)
// bar, where the steam table begins
const LOWEST_PRESSURE = 0.0062
const MBAR_PER_BAR = 1000

// kg/s through the valve at this opening, 0 to 1, and steam pressure in bar
export const turbineValveFlow = (opening: number, pressure: number) =>
  (opening * FULL_LOAD_TURBINE_STEAM * pressure) / VALVE_RATED_PRESSURE

// The steam at the valve: bar behind the steam generators, mbar in the condenser, and how open the isolation valves are
export type TurbineInlet = {
  readonly pressure: number
  readonly condenserPressure: number
  readonly isolation: number
  // Where steam leaves the turbine on the way; none when left out
  readonly bleed?: Bleed
  // Share of the full heating of the reheater, 0 to 1; none when left out
  readonly reheaterShare?: number
}

// kg/s through the turbine, and kJ each kg gives to the shaft
export type TurbineSteam = { readonly flow: number; readonly drop: number }

export const NO_TURBINE_STEAM: TurbineSteam = { flow: 0, drop: 0 }

// What the generator has to do with the speed control (ADR 0022)
export type Grid = {
  readonly connected: () => boolean
  // At the moment of a turbine trip
  readonly tripped: () => void
}

const NO_GRID: Grid = { connected: () => false, tripped: () => undefined }

export type SpeedControlReadout = {
  readonly turbineTripped: boolean
  // The first cause of the trip while tripped; null before the first RESET
  readonly turbineTripCause: TurbineTripCause | "by hand" | null
  // What is picked, or null
  readonly turbineSpeedSetting: TurbineSetting | null
  // rpm on top of 3000
  readonly turbineSpeedTrim: number
  // Percent open
  readonly turbineValveOpening: number
  // kg/s
  readonly turbineSteamFlow: number
}

// kJ/kg between the inlet and the exhaust at this flow; 0 with no pressure to expand from
function enthalpyDrop(
  { pressure, condenserPressure, bleed, reheaterShare }: TurbineInlet,
  flow: number,
): number {
  const back = Math.max(condenserPressure / MBAR_PER_BAR, LOWEST_PRESSURE)
  if (!(pressure > back)) return 0
  return expandTurbine(saturatedSteam(pressure), flow, back, bleed ?? NO_BLEED, reheaterShare).drop
}

// Answers why the setting is not taken at this rotor speed, or null when it is
function settingRefusal(next: TurbineSetting, rotorSpeed: number, onGrid: boolean): string | null {
  const what = next === "overspeed" ? "Overspeed test" : "Turbine speed"
  if (onGrid) return `${what} refused: generator on the grid`
  if (next !== "overspeed") return TURBINE_SPEEDS.includes(next) ? null : `No turbine speed ${next}`
  if (Math.abs(rotorSpeed - TEST_FROM) <= TEST_WITHIN) return null
  return `Overspeed test refused: turbine not at ${TEST_FROM} rpm`
}

// Answers why the speed trim is not taken, or null when it is
function trimRefusal(next: number, tripped: boolean, setting: TurbineSetting | null, onGrid: boolean) {
  if (onGrid) return "Speed trim refused: generator on the grid"
  if (tripped) return "Speed trim refused: turbine tripped"
  if (setting !== RATED) return `Speed trim refused: turbine speed not set to ${RATED} rpm`
  if (Math.abs(next) <= MOST_TRIM) return null
  return `Speed trim refused: not from ${RATED - MOST_TRIM} to ${RATED + MOST_TRIM} rpm`
}

// Takes the speed of the rotor as it is by now, where it logs what was switched and which protection stands. A turbine
// starts tripped
export function createSpeedControl(
  rotorSpeed: () => number,
  record: (text: string) => void = () => undefined,
  standing: () => TurbineTripCause | null = () => null,
  grid: Grid = NO_GRID,
  offset = 0,
) {
  let tripped = true
  let cause: TurbineTripCause | "by hand" | null = null
  let setting: TurbineSetting | null = null
  let trim = 0
  // rpm that the ramp has reached
  let reference = 0
  let opening = 0
  let steam = NO_TURBINE_STEAM

  const shut = () => {
    opening = 0
    steam = NO_TURBINE_STEAM
  }

  // A tripped turbine keeps its first cause
  const tripBy = (by: TurbineTripCause | "by hand") => {
    if (tripped) return false
    tripped = true
    cause = by
    setting = null
    trim = 0
    shut()
    return true
  }

  // MW that takes the rotor along the ramp
  const wanted = (chosen: number, dt: number) => {
    const speed = rotorSpeed()
    const next = approach(reference, chosen, RAMP * dt)
    const ramp = (rotorEnergyAt(next) - rotorEnergyAt(reference)) / dt
    const off = (rotorEnergyAt(reference) - rotorEnergyAt(speed)) / CORRECTION_SECONDS
    reference = next
    return Math.max(rotorLossesAt(speed) + ramp + off, 0)
  }

  // Opens the valve this far, 0 to 1
  const open = (part: number, drop: number, inlet: TurbineInlet) => {
    const { pressure, isolation } = inlet
    opening = part
    const flow = drop > 0 ? isolation * turbineValveFlow(opening, pressure) : 0
    steam = { flow, drop: enthalpyDrop(inlet, flow) }
  }

  // Sets the valve for the kg/s of the load control: fully open where the steam pressure cannot give them
  const admit = (flow: number, inlet: TurbineInlet) => {
    const full = turbineValveFlow(1, inlet.pressure)
    const part = full > flow ? flow / full : 1
    // At the very flow that will pass, so that the turbine is worked out once in a step
    open(part, enthalpyDrop(inlet, turbineValveFlow(part, inlet.pressure)), inlet)
  }

  // Sets the valve for one step
  const move = (chosen: number, dt: number, inlet: TurbineInlet) => {
    const { pressure } = inlet
    const power = wanted(chosen, dt)
    const drop = enthalpyDrop(inlet, steam.flow)
    const full = drop > 0 ? (turbineValveFlow(1, pressure) * drop) / 1000 : 0
    // With no steam to work with the valve opens as far as it goes
    open(full > 0 ? Math.min(power / full, 1) : Number(power > 0), drop, inlet)
  }

  return {
    // Starts reset, passing the kg/s of a turbine on load
    startOnLoad: (flow: number, inlet: TurbineInlet): void => {
      tripped = false
      admit(flow, inlet)
    },
    trip: (): null => {
      if (tripBy("by hand")) {
        record("Turbine tripped by hand")
        grid.tripped()
      }
      return null
    },
    // Trips on the cause that stands; the alarm logs it
    protect: (): void => {
      const by = standing()
      if (by !== null && tripBy(by)) grid.tripped()
    },
    tripped: (): boolean => tripped,
    steamFlow: (): number => steam.flow,
    // The grid takes the speed: none is picked
    release: (): void => {
      setting = null
      trim = 0
    },
    // Off the grid the control takes over at 3000 rpm by itself
    takeOver: (): void => {
      setting = RATED
      trim = 0
      reference = rotorSpeed()
    },
    // The cause while a protection has the turbine tripped, otherwise null
    protectionTrip: (): TurbineTripCause | null => (cause === "by hand" ? null : cause),
    // Answers with a refusal reason, or null when accepted
    reset: (): string | null => {
      if (!tripped) return null
      if (rotorSpeed() < GEAR_SPEED) return "Turbine reset refused: rotor not on turning gear"
      const by = standing()
      if (by !== null) return `Turbine reset refused: ${by}`
      tripped = false
      cause = null
      record("Turbine reset")
      return null
    },
    choose: (next: TurbineSetting): string | null => {
      if (tripped) return "Turbine speed refused: turbine tripped"
      // Choosing a speed also takes the trim away
      if (next === setting && trim === 0) return null
      const reason = settingRefusal(next, rotorSpeed(), grid.connected())
      if (reason !== null) return reason
      setting = next
      trim = 0
      reference = rotorSpeed()
      record(next === "overspeed" ? "Overspeed test started" : `Turbine speed set to ${next} rpm`)
      return null
    },
    // One rpm lower or higher than now
    trim: (by: -1 | 1): string | null => {
      const next = trim + by
      const reason = trimRefusal(next, tripped, setting, grid.connected())
      if (reason !== null) return reason
      trim = next
      record(`Speed trim to ${RATED + trim} rpm`)
      return null
    },
    // Takes the steam at the valve and the kg/s the load control asks for, null off the grid, and answers with what goes
    // through the turbine in this step
    step: (dt: number, inlet: TurbineInlet, load: number | null = null): TurbineSteam => {
      if (load !== null) admit(load, inlet)
      // The overspeed test has no end: the trip ends it
      else if (setting === "overspeed") move(Number.POSITIVE_INFINITY, dt, inlet)
      else if (setting !== null) move(setting === RATED ? setting + offset + trim : setting, dt, inlet)
      return steam
    },
    // MW on the shaft at the last step
    power: (): number => (steam.flow * steam.drop) / 1000,
    readout: (): SpeedControlReadout => ({
      turbineTripped: tripped,
      turbineTripCause: cause,
      turbineSpeedSetting: setting,
      turbineSpeedTrim: trim,
      turbineValveOpening: opening * 100,
      turbineSteamFlow: steam.flow,
    }),
  }
}

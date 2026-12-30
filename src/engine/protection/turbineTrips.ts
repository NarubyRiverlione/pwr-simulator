/**
 * The protections that trip the turbine (ADR 0021): the setpoints and which cause stands. The speed control trips on
 * one and refuses RESET while it stands. The trips on lost cooling water and on shut isolation valves are there for the
 * model: it does not raise the condenser pressure when steam arrives without cooling water, and behind shut valves the
 * speed control would open the turbine valve wide.
 */

// rpm
const OVERSPEED = 3300 // (A)
// mbar in the condenser
const CONDENSER_PRESSURE = 254 // (A)
// bar above the atmosphere on the bearings
const LUBE_OIL_PRESSURE = 0.4 // (A)

export type TurbineTripCause =
  | "overspeed"
  | "condenser pressure"
  | "lube oil pressure"
  | "reactor scram"
  | "no cooling water pump"
  | "isolation valves shut"

// What the trips read of the plant
export type TurbineTripReadings = {
  readonly rotorSpeed: number
  readonly condenserPressure: number
  readonly lubeOilPressure: number
  readonly scrammed: boolean
  // Whether any cooling water pump runs
  readonly cooled: boolean
  // Where the switch of the main steam isolation valves is, not how far they have travelled
  readonly isolationSwitchedOpen: boolean
}

// In the order in which they are named when several come at once
const TRIPS: readonly (readonly [TurbineTripCause, (readings: TurbineTripReadings) => boolean])[] = [
  ["overspeed", ({ rotorSpeed }) => rotorSpeed >= OVERSPEED],
  ["condenser pressure", ({ condenserPressure }) => condenserPressure >= CONDENSER_PRESSURE],
  ["lube oil pressure", ({ lubeOilPressure }) => lubeOilPressure < LUBE_OIL_PRESSURE],
  ["reactor scram", ({ scrammed }) => scrammed],
  ["no cooling water pump", ({ cooled }) => !cooled],
  ["isolation valves shut", ({ isolationSwitchedOpen }) => !isolationSwitchedOpen],
]

// The cause that stands, or null
export const turbineTripCause = (readings: TurbineTripReadings): TurbineTripCause | null =>
  TRIPS.find(([, stands]) => stands(readings))?.[0] ?? null

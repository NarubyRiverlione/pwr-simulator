/**
 * The hotwell and the condensate storage tank, with the makeup and reject valves between them (ADR 0014). The condensed
 * bypass steam goes into the hotwell and the condensate pumps take it out; steam to the atmosphere is counted as lost.
 * The start-up feed pump draws from the tank too, before makeup (ADR 0015). Water is kept as mass. In a step it arrives before it leaves, and the deaerator valve draws before reject, so an almost
 * empty hotwell passes on what comes in. Reject takes no more than the condensate pumps have left over (ADR 0015). Makeup passes what the hotwell has room for and reject what the tank has room
 * for, also with the switch on OPEN. The water of the hotwell has one temperature, mixed from what comes in. The heat of
 * the water is its mass times WATER_HEAT and its temperature.
 */

// kg/m³ of the water in the hotwell and the tank (A)
export const CONDENSATE_DENSITY = 1000 // (A)
// kJ/(kg·K) of the condensate and the tank water, whose enthalpy is this times its temperature in °C
export const WATER_HEAT = 4.19
// m³ at 100 % of the hotwell (A), and of the condensate storage tank
export const HOTWELL_VOLUME = 602 // (A)
export const TANK_VOLUME = 1700
// Percent of the hotwell at the start
export const HOTWELL_NORMAL_LEVEL = 50
// Percent at which each valve starts to open in automatic, and at which it is fully open
const MAKEUP = { starts: 44, full: 17 }
const REJECT = { starts: 58, full: 83 }
// kg/s of each valve fully open (A)
export const VALVE_FLOW = 300 // (A)
// °C of the water in the tank, that of the sea (A)
export const TANK_TEMPERATURE = 12 // (A)

export type HotwellValve = "makeup" | "reject"
export type ValveSwitch = "auto" | "open" | "shut"

export type HotwellReadout = {
  // Percent of the hotwell, and m³ in the tank
  readonly hotwellLevel: number
  readonly tankContent: number
  // kg/s at the last step
  readonly makeupFlow: number
  readonly rejectFlow: number
  readonly makeupSwitch: ValveSwitch
  readonly rejectSwitch: ValveSwitch
  // kg: held in the hotwell and the tank, and lost to the atmosphere since the start
  readonly condensate: { readonly hotwell: number; readonly tank: number; readonly lost: number }
}

const HOTWELL_CAPACITY = HOTWELL_VOLUME * CONDENSATE_DENSITY
const TANK_CAPACITY = TANK_VOLUME * CONDENSATE_DENSITY

// Part open, 0 to 1, between the two levels of a valve
const between = (level: number, { starts, full }: { starts: number; full: number }) =>
  Math.min(Math.max((level - starts) / (full - starts), 0), 1)

// kg in the hotwell and the tank at the start
export type Start = { readonly hotwell?: number; readonly tank?: number }

// Takes the °C of the water at the start
export function createHotwell(temperature: number, start: Start = {}) {
  let mass = start.hotwell ?? (HOTWELL_NORMAL_LEVEL / 100) * HOTWELL_CAPACITY
  let tank = start.tank ?? TANK_CAPACITY
  let water = temperature
  let lost = 0
  let makeupFlow = 0
  let rejectFlow = 0
  const switches: Record<HotwellValve, ValveSwitch> = { makeup: "auto", reject: "auto" }

  const level = () => (mass / HOTWELL_CAPACITY) * 100
  const opening = (valve: HotwellValve) => {
    if (switches[valve] !== "auto") return switches[valve] === "open" ? 1 : 0
    return between(level(), valve === "makeup" ? MAKEUP : REJECT)
  }
  // kg that a valve would pass in this time
  const passes = (valve: HotwellValve, dt: number) => opening(valve) * VALVE_FLOW * dt

  // MJ in this mass of water at this temperature
  const heatOf = (kg: number, temperature: number) => (kg * WATER_HEAT * temperature) / 1000

  const mix = (condensed: number, at: number, madeUp: number) => {
    const total = mass + condensed + madeUp
    if (total > 0) water = (mass * water + condensed * at + madeUp * TANK_TEMPERATURE) / total
  }

  return {
    // kg/s the condensate pumps can draw in this step, with these kg of condensate arriving and these kg/s taken out
    // of the tank beside makeup
    available: (condensed: number, dt: number, beside = 0) => {
      return (mass + condensed + Math.max(Math.min(passes("makeup", dt), tank - beside * dt), 0)) / dt
    },
    // kg/s the tank can give in this step
    stock: (dt: number) => tank / dt,
    // Takes the kg condensed and their °C, the kg/s drawn for the deaerator and the kg of steam let out, over dt seconds, and
    // the kg/s the condensate pumps have left for reject and those the start-up feed pump drew from the tank; returns
    // the MJ that came from the tank with makeup and with that pump, and went back to it with reject
    step: (
      condensed: number,
      at: number,
      drawn: number,
      released: number,
      dt: number,
      spare = Number.POSITIVE_INFINITY,
      beside = 0,
    ) => {
      // At most what the tank holds, so rounding cannot take it below nothing
      const fed = Math.min(beside * dt, tank)
      tank -= fed
      const offered = Math.min(passes("makeup", dt), tank)
      const asked = Math.min(passes("reject", dt), Math.max(spare, 0) * dt)
      const left = mass + condensed - drawn * dt
      const wanted = Math.max(Math.min(asked, left + offered), 0)
      // Only what the hotwell has room for
      const madeUp = Math.max(Math.min(offered, HOTWELL_CAPACITY - left + wanted), 0)
      const rejected = Math.max(Math.min(wanted, left + madeUp, TANK_CAPACITY - tank + madeUp), 0)
      mix(condensed, at, madeUp)
      // Rounding must not leave a trace below nothing
      mass = Math.max(left + madeUp - rejected, 0)
      tank = Math.max(tank - madeUp + rejected, 0)
      lost += released
      makeupFlow = madeUp / dt
      rejectFlow = rejected / dt
      return {
        makeup: heatOf(madeUp, TANK_TEMPERATURE),
        startUpFeed: heatOf(fed, TANK_TEMPERATURE),
        reject: heatOf(rejected, water),
      }
    },
    // MJ held in the water of the hotwell, from 0 °C
    heat: () => heatOf(mass, water),
    temperature: () => water,
    position: (valve: HotwellValve) => switches[valve],
    switchValve: (valve: HotwellValve, position: ValveSwitch) => {
      switches[valve] = position
    },
    readout: (): HotwellReadout => ({
      hotwellLevel: level(),
      tankContent: tank / CONDENSATE_DENSITY,
      makeupFlow,
      rejectFlow,
      makeupSwitch: switches.makeup,
      rejectSwitch: switches.reject,
      condensate: { hotwell: mass, tank, lost },
    }),
  }
}

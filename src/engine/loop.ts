/**
 * The lumped, liquid-only primary loop: fuel, core, hot leg, steam generator tubes, cold leg and the loop metal
 * (ADR 0006). Coolant moves from node to node with the flow, so a temperature change takes about 10 s to go round at
 * full flow. Pressure is given from outside; the pressurizer and its water are in pressurizer.ts.
 */
import { liquid, saturationTemperature } from "./water/index.ts"
import type { State } from "./water/index.ts"

export const PUMP_COUNT = 4
// Heat each running pump adds to the coolant, MW
export const PUMP_HEAT_MW = 3.5
// kg/s with all four pumps
export const FULL_FLOW = 17_200
// Fraction of full flow that remains with all pumps off
export const NATURAL_CIRCULATION = 0.04

// Time constant for half flow 10 s after all pumps trip (A)
const FLOW_TIME_CONSTANT = 10 / Math.log((1 - NATURAL_CIRCULATION) / (0.5 - NATURAL_CIRCULATION))
// m³: 340 m³ of coolant less the 51 m³ pressurizer
export const LOOP_VOLUME = 340 - 51
// Share of the loop volume per node (A)
const SHARE = { core: 0.15, hot: 0.2, tubes: 0.35, cold: 0.3 }
// MJ/K
const METAL_CAPACITY = 700 // (A)
const FUEL_CAPACITY = 33
// Seconds in which the metal follows the coolant (A)
const METAL_TIME_CONSTANT = 60
// MW/K from fuel to coolant at full flow
const FUEL_CONDUCTANCE = 6.3
// Part of the fuel to coolant resistance that is the water film, which grows as the flow drops (A)
const FILM_SHARE = 0.2
// The water data for the liquid ends here, °C
const MAX_PROPERTY_TEMPERATURE = 350

export type Temperatures = {
  readonly fuel: number
  // Also the core outlet
  readonly core: number
  readonly hot: number
  readonly tubes: number
  readonly cold: number
  readonly metal: number
}

export type LoopState = Temperatures & {
  // Fraction of full flow
  readonly flow: number
}

// Heat in MW: from the core into the fuel and from the pumps into the coolant, out of it to the two sinks
export type Heat = {
  readonly core: number
  readonly pumps: number
  readonly residualHeatRemoval: number
  readonly steamGenerator: number
}

export function flowTarget(runningPumps: number): number {
  return Math.max(runningPumps / PUMP_COUNT, NATURAL_CIRCULATION)
}

// Iterations that settle the temperatures round the loop, far more than needed
const SETTLING = 100

/**
 * The loop at rest at a coolant average. With heat going round, from the pumps and at power from the core, to the
 * steam generator, the temperatures differ round the loop and in its metal; starting from that keeps a preset from
 * drifting.
 */
export function loopAtRest(
  coolant: number,
  fuel: number,
  runningPumps: number,
  steamGenerator: number,
  pressure: number,
  core: number,
): LoopState {
  const flow = flowTarget(runningPumps)
  const water = coolantProperties(coolant, pressure)
  const transport = (flow * FULL_FLOW * water.capacity) / water.mass
  const heat = { core, hot: 0, tubes: -steamGenerator, cold: runningPumps * PUMP_HEAT_MW }
  const order = ["core", "hot", "tubes", "cold"] as const
  const at = { core: coolant, hot: coolant, tubes: coolant, cold: coolant }
  let metal = coolant
  for (let i = 0; i < SETTLING; i++) {
    for (const [index, name] of order.entries()) {
      const upstream = at[order[(index + 3) % 4] as (typeof order)[number]]
      const toMetal = (METAL_CAPACITY * SHARE[name]) / METAL_TIME_CONSTANT
      at[name] = (transport * upstream + heat[name] + toMetal * metal) / (transport + toMetal)
    }
    metal = order.reduce((sum, name) => sum + SHARE[name] * at[name], 0)
    // Only the differences are settled; the average stays where it was asked for
    const shift = coolant - (at.core + at.cold) / 2
    for (const name of order) at[name] += shift
    metal += shift
  }
  return { ...at, metal, fuel, flow }
}

// The average of what enters and what leaves the core
export function coolantAverage({ core, cold }: Temperatures): number {
  return (core + cold) / 2
}

export function fuelConductance(flow: number): number {
  return FUEL_CONDUCTANCE / (1 - FILM_SHARE + FILM_SHARE * flow ** -0.8)
}

// Mass in kg and heat capacity in MJ/K of the coolant; past boiling, which ends a session, boiling point data is kept
function coolantProperties(temperature: number, pressure: number): { mass: number; capacity: number } {
  const limit = Math.min(MAX_PROPERTY_TEMPERATURE, saturationTemperature(pressure) - 0.01)
  const { density, cp } = liquid(Math.min(temperature, limit), pressure) as State
  const mass = LOOP_VOLUME * density
  return { mass, capacity: (mass * cp) / 1000 }
}

// Heat in MJ/K of the loop with its metal, without the fuel
export function loopCapacity(state: LoopState, pressure: number): number {
  return coolantProperties(coolantAverage(state), pressure).capacity + METAL_CAPACITY
}

// One explicit step; returns the new state and the change of stored heat in MJ
export function stepLoop(
  state: LoopState,
  heat: Heat,
  runningPumps: number,
  pressure: number,
  dt: number,
): { state: LoopState; stored: number } {
  const average = coolantAverage(state)
  const { mass, capacity } = coolantProperties(average, pressure)
  // One specific heat for the whole loop, so that moving coolant neither makes nor loses energy
  const specificHeat = capacity / mass
  const transport = state.flow * FULL_FLOW * specificHeat
  const fromFuel = fuelConductance(state.flow) * (state.fuel - average)

  const node = (name: keyof typeof SHARE, upstream: number, power: number) => {
    const share = SHARE[name]
    const toMetal = ((METAL_CAPACITY * share) / METAL_TIME_CONSTANT) * (state[name] - state.metal)
    const temperature =
      state[name] + (dt * (transport * (upstream - state[name]) + power - toMetal)) / (capacity * share)
    return { temperature, toMetal }
  }
  const core = node("core", state.cold, fromFuel)
  const hot = node("hot", state.core, 0)
  const tubes = node("tubes", state.hot, -heat.steamGenerator)
  // Residual heat removal returns its cooled water to the cold leg, where the pumps also are
  const cold = node("cold", state.tubes, heat.pumps - heat.residualHeatRemoval)

  const next: LoopState = {
    core: core.temperature,
    hot: hot.temperature,
    tubes: tubes.temperature,
    cold: cold.temperature,
    metal: state.metal + (dt * (core.toMetal + hot.toMetal + tubes.toMetal + cold.toMetal)) / METAL_CAPACITY,
    fuel: state.fuel + (dt * (heat.core - fromFuel)) / FUEL_CAPACITY,
    flow:
      flowTarget(runningPumps) + (state.flow - flowTarget(runningPumps)) * Math.exp(-dt / FLOW_TIME_CONSTANT),
  }

  const water = (Object.keys(SHARE) as (keyof typeof SHARE)[]).reduce(
    (sum, name) => sum + capacity * SHARE[name] * (next[name] - state[name]),
    0,
  )
  const stored =
    water + METAL_CAPACITY * (next.metal - state.metal) + FUEL_CAPACITY * (next.fuel - state.fuel)
  return { state: next, stored }
}

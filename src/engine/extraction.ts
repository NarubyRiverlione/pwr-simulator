/**
 * What the heaters and the deaerator get of the turbine (ADR 0023): the streams that leave it at a flow and an inlet
 * pressure, the drains of the two heaters, and the part of the turbine flow that each asks for. The primary loop works
 * with these at every step, and the start on load (onLoad.ts) with the same, so that it begins where they hold.
 */
import { DRAIN_APPROACH, saturationAt, tabledFeedwaterEnthalpy } from "./feedwater.ts"
import { WATER_HEAT } from "./hotwell.ts"
import { saturatedSteam } from "./steamTable.ts"
import {
  expandTurbine,
  extractionPressure,
  HIGH_PRESSURE_EXTRACTION,
  LOW_PRESSURE_EXTRACTION,
} from "./turbine.ts"
import type { Bleed, Expansion, Stream } from "./turbine.ts"

// The most of the turbine steam that an extraction takes (A)
export const MOST_BLEED = 0.25 // (A)

// The reheater's steam in kg/s, the °C behind it and the percent of water in the exhaust, at this turbine flow
function reheatOf(expansion: Expansion | null, flow: number) {
  if (expansion === null)
    return {
      reheater: { flow: 0, enthalpy: 0 },
      separatorOutlet: null,
      lowPressureInlet: null,
      exhaustMoisture: null,
    }
  return {
    reheater: { flow: expansion.reheater.flow * flow, enthalpy: expansion.reheater.enthalpy },
    separatorOutlet: expansion.separatorOutlet,
    lowPressureInlet: expansion.lowPressureInlet,
    exhaustMoisture: expansion.exhaust.moisture * 100,
  }
}

type Turbine = {
  // kg/s, bar at the inlet and mbar in the condenser
  readonly flow: number
  readonly pressure: number
  readonly condenserPressure: number
  // Share of the full heating of the reheater, 0 to 1
  readonly share: number
  readonly bleed: Bleed
}

// °C of the water that cools the drains
type Cooled = { readonly deaerator: number; readonly hotwell: number }

// What leaves the turbine, in kg/s, and the kJ/kg of each drain
export function turbineAt({ flow, pressure, condenserPressure, share, bleed }: Turbine, water: Cooled) {
  const expansion: Expansion | null =
    flow > 0 ? expandTurbine(saturatedSteam(pressure), flow, condenserPressure / 1000, bleed, share) : null
  const stream = (name: keyof Expansion["streams"]): Stream => {
    const of = expansion?.streams[name]
    return of ? { flow: of.flow * flow, enthalpy: of.enthalpy } : { flow: 0, enthalpy: 0 }
  }
  // A drain leaves a little warmer than the water that cools it, and no warmer than the steam it comes from
  const cooled = (full: number, inlet: number) =>
    WATER_HEAT * Math.min(inlet + DRAIN_APPROACH, saturationAt(extractionPressure(full, flow)))
  return {
    highPressureHeater: stream("highPressureHeater"),
    ...reheatOf(expansion, flow),
    deaerator: stream("deaerator"),
    separatorDrain: stream("separatorDrain"),
    lowPressureHeater: stream("lowPressureHeater"),
    lowPressureDrain: stream("lowPressureDrain"),
    exhaust: stream("exhaust"),
    highPressureDrain: cooled(HIGH_PRESSURE_EXTRACTION, water.deaerator),
    lowPressureCooled: cooled(LOW_PRESSURE_EXTRACTION, water.hotwell),
  }
}

export type TurbineOut = ReturnType<typeof turbineAt>

// °C a heater with this extraction at full load would bring water at this °C to
export const heaterTarget = (full: number, flow: number, inlet: number) =>
  flow > 0 ? Math.max(saturationAt(extractionPressure(full, flow)), inlet) : inlet

// The part of the turbine flow that carries these MW to a heater, in steam that gives this many kJ/kg
export const bled = (flow: number, power: number, gives: number) =>
  flow > 0 && gives > 0 ? Math.min((power * 1000) / gives / flow, MOST_BLEED) : 0

// MW that the reheater's drain brings the high pressure heater, which it condenses on in
export const fromReheaterDrain = ({ reheater, highPressureDrain }: TurbineOut) =>
  (reheater.flow * (reheater.enthalpy - highPressureDrain)) / 1000

// The drains that go into the deaerator beside its own steam, with the kW they bring above water of 0 °C. What the high
// pressure heater does not ask for of the reheater's drain leaves with it, which is then warmer
export function heaterDrains(out: TurbineOut, passedOn: number) {
  const highPressureDrained = out.highPressureHeater.flow + out.reheater.flow
  return {
    flow: highPressureDrained + out.separatorDrain.flow,
    power:
      highPressureDrained * out.highPressureDrain +
      passedOn * 1000 +
      out.separatorDrain.flow * out.separatorDrain.enthalpy,
  }
}

// MW the high pressure heater asks for, to bring this feedwater in kg/s from the deaerator to its target
export const highPressureDuty = (feed: number, from: number, to: number) =>
  Math.max((feed * (tabledFeedwaterEnthalpy(to) - tabledFeedwaterEnthalpy(from))) / 1000, 0)

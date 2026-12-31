/**
 * The secondary side at rest with the turbine on load (ADR 0023), for a preset that starts there: the steam pressure at
 * which the steam of the turbine and the reheater carries the heat away, the temperatures of the heaters, the deaerator
 * and the condenser, and what leaves the turbine. It is found by going round with the engine's own equations until it
 * stands still. The reheater is at its full share, the bypass shut and all cooling water pumps run.
 */
import { BYPASS_SETPOINT } from "./bypass.ts"
import { condensingTemperature, createCondenser } from "./condenser.ts"
import { createDeaerator, extractionTemperature, warming } from "./deaerator.ts"
import {
  bled,
  fromReheaterDrain,
  heaterDrains,
  heaterTarget,
  highPressureDuty,
  MOST_BLEED,
  turbineAt,
} from "./extraction.ts"
import { FULL_LOAD_TURBINE_STEAM, tabledFeedwaterEnthalpy } from "./feedwater.ts"
import { atPressure } from "./saturation.ts"
import { steamGeneratorConductance } from "./steamGenerator.ts"
import { HIGH_PRESSURE_EXTRACTION, LOW_PRESSURE_EXTRACTION, NO_BLEED } from "./turbine.ts"
import type { VacuumSwitch } from "./vacuum.ts"

// Rounds, many times what it takes to stand still
const ROUNDS = 60
// bar between which the steam pressure is looked for
const PRESSURES = [20, BYPASS_SETPOINT] as const

// MW that reach the steam generators at this coolant average and steam pressure in bar, with all pumps running
const heatAt = (coolant: number, pressure: number) =>
  steamGeneratorConductance(1) * (coolant - atPressure(pressure).temperature)

// The bar at which the heat that arrives is what this flow of steam, made from feedwater of this kJ/kg, takes away
function pressureFor(coolant: number, steam: number, feed: number): number {
  let [low, high]: [number, number] = [...PRESSURES]
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2
    // At a higher pressure less heat arrives, by far more than each kg takes less
    if (heatAt(coolant, middle) > (steam * (atPressure(middle).steamEnthalpy - feed)) / 1000) low = middle
    else high = middle
  }
  return (low + high) / 2
}

export type Condensing = { readonly flow: number; readonly enthalpy: number }

// Takes the percent turbine load, the °C of the coolant average, and the vacuum pumps
export function secondaryOnLoad(load: number, coolant: number, vacuumSwitches: readonly VacuumSwitch[]) {
  const flow = (load / 100) * FULL_LOAD_TURBINE_STEAM
  const deaerator = extractionTemperature(flow)
  const tank = createDeaerator(deaerator, { heating: true })
  const feedTemperature = heaterTarget(HIGH_PRESSURE_EXTRACTION, flow, deaerator)
  const feed = tabledFeedwaterEnthalpy(feedTemperature)
  let pressure = BYPASS_SETPOINT
  let condensate: Condensing = { flow, enthalpy: atPressure(pressure).steamEnthalpy }
  let hotwell = condensingTemperature(condensate, 1)
  let condenserPressure = 0
  let bleed = NO_BLEED
  const round = () => {
    const vacuum = createCondenser([true, true, true, true], condensate, { switches: vacuumSwitches })
    condenserPressure = vacuum.pressure()
    const out = turbineAt({ flow, pressure, condenserPressure, share: 1, bleed }, { deaerator, hotwell })
    const steam = flow + out.reheater.flow
    pressure = pressureFor(coolant, steam, feed)
    const cooled = { flow: out.lowPressureHeater.flow, enthalpy: out.lowPressureCooled }
    const toSea = [out.exhaust, out.lowPressureDrain, cooled]
    const arriving = toSea.reduce((sum, stream) => sum + stream.flow, 0)
    condensate = {
      flow: arriving,
      enthalpy: toSea.reduce((sum, stream) => sum + stream.flow * stream.enthalpy, 0) / arriving,
    }
    hotwell = condensingTemperature(condensate, 1)
    const beside = heaterDrains(out, 0)
    const inflow = steam - beside.flow - out.deaerator.flow
    const lowPressureTemperature = heaterTarget(LOW_PRESSURE_EXTRACTION, flow, hotwell)
    const wanted = highPressureDuty(steam, deaerator, feedTemperature)
    const toDeaerator = tank.steamDemand(flow, out.deaerator.enthalpy, inflow, lowPressureTemperature, beside)
    bleed = {
      highPressure: bled(
        flow,
        Math.max(wanted - fromReheaterDrain(out), 0),
        out.highPressureHeater.enthalpy - out.highPressureDrain,
      ),
      deaerator: Math.min(toDeaerator / flow, MOST_BLEED),
      lowPressure: bled(
        flow,
        warming(inflow, hotwell, lowPressureTemperature),
        out.lowPressureHeater.enthalpy - out.lowPressureCooled,
      ),
    }
    return { out, steam, inflow, lowPressureTemperature, highPressureWanted: wanted }
  }
  let now = round()
  for (let i = 1; i < ROUNDS; i++) now = round()
  return {
    ...now,
    heat: heatAt(coolant, pressure),
    load,
    turbineFlow: flow,
    pressure,
    condenserPressure,
    condensate,
    hotwell,
    deaerator,
    feedTemperature,
    bleed,
  }
}

export type OnLoad = ReturnType<typeof secondaryOnLoad>

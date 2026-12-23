/**
 * The primary loop as the engine uses it: the pumps, residual heat removal and pressure control the operator switches,
 * the loop they drive, its pressurizer and the energy totals. Commands answer with a refusal reason, or null when
 * accepted.
 */
import { activeAlarms } from "./alarms.ts"
import { interimHeatSinkPower } from "./interimHeatSink.ts"
import {
  coolantAverage,
  LOOP_VOLUME,
  loopAtRest,
  loopCapacity,
  PUMP_COUNT,
  PUMP_HEAT_MW,
  stepLoop,
} from "./loop.ts"
import type { Heat, LoopState } from "./loop.ts"
import type { PlantState } from "./presets.ts"
import { pressureSetpoint } from "./pressureControl.ts"
import { createPressurizer } from "./pressurizer.ts"
import type { PressurizerReadout } from "./pressurizer.ts"
import { atTemperature } from "./saturation.ts"
import { residualHeatRemovalBlock, residualHeatRemovalPower } from "./rhr.ts"

// bar
const PUMP_MIN_PRESSURE = 25
// So that rounding in the pressurizer does not refuse a start at the minimum itself
const ROUNDING = 1e-6

export type PrimaryReadout = Pick<
  PlantState,
  "coolantAverage" | "hotLeg" | "coldLeg" | "fuel" | "pumps" | "residualHeatRemoval" | "energy" | "alarms"
> &
  PressurizerReadout &
  Pick<PlantState, "pressureControl"> & {
    // bar
    readonly pressureSetpoint: number
    // Coolant flow in percent of full flow
    readonly flow: number
    readonly residualHeatRemovalBlocked: boolean
    // MW at the last step
    readonly heat: Heat
  }

const NO_HEAT: Heat = { pumps: 0, residualHeatRemoval: 0, heatSink: 0 }

// kg of coolant in the loop; its change is what surges into or out of the pressurizer
const loopMass = (coolant: number) => LOOP_VOLUME * atTemperature(coolant).waterDensity

export function createPrimaryLoop(start: PlantState) {
  const pumps = [...start.pumps]
  const running = () => pumps.filter(Boolean).length
  let residualHeatRemoval = start.residualHeatRemoval
  let loop: LoopState = loopAtRest(start.coolantAverage, start.fuel, running())
  let energy = { ...start.energy }
  let heat = NO_HEAT
  let pressureControl = start.pressureControl
  const pressurizer = createPressurizer(start.pressure, start.coolantAverage)
  let mass = loopMass(start.coolantAverage)

  return {
    step: (dt: number) => {
      const pressure = pressurizer.pressure()
      const coolant = coolantAverage(loop)
      const pumpHeat = running() * PUMP_HEAT_MW
      heat = {
        pumps: pumpHeat,
        residualHeatRemoval: residualHeatRemoval
          ? residualHeatRemovalPower(pumpHeat, coolant, loopCapacity(loop, pressure))
          : 0,
        heatSink: interimHeatSinkPower(pumpHeat, coolant),
      }
      const { state, stored } = stepLoop(loop, heat, running(), pressure, dt)
      loop = state
      const average = coolantAverage(loop)
      const before = mass
      mass = loopMass(average)
      const surged = pressurizer.step(
        {
          control: pressureControl,
          setpoint: pressureSetpoint(average),
          coolant: average,
          hotLeg: loop.hot,
          coldLeg: loop.cold,
          expansion: (before - mass) / dt,
        },
        dt,
      )
      // The pressurizer's share: heaters, heat loss, valve discharge and the water it exchanges with the loop
      energy = {
        added: energy.added + heat.pumps * dt + surged.added,
        removed: energy.removed + (heat.residualHeatRemoval + heat.heatSink) * dt + surged.removed,
        stored: energy.stored + stored + surged.stored,
      }
    },
    switchPump: (pump: number, on: boolean): string | null => {
      if (!Number.isInteger(pump) || pump < 0 || pump >= PUMP_COUNT)
        return `No reactor coolant pump ${pump + 1}`
      if (on && !pumps[pump] && pressurizer.pressure() < PUMP_MIN_PRESSURE - ROUNDING)
        return `Pump ${pump + 1} start refused: pressure below ${PUMP_MIN_PRESSURE} bar`
      pumps[pump] = on
      return null
    },
    switchPressureControl: (on: boolean) => {
      pressureControl = on
    },
    switchResidualHeatRemoval: (on: boolean): string | null => {
      const block = residualHeatRemovalBlock(pressurizer.pressure(), coolantAverage(loop))
      if (on && !residualHeatRemoval && block) return `Residual heat removal refused: ${block}`
      residualHeatRemoval = on
      return null
    },
    coolant: () => coolantAverage(loop),
    fuel: () => loop.fuel,
    running: (pump: number) => pumps[pump] === true,
    inService: () => residualHeatRemoval,
    controlling: () => pressureControl,
    valveOpen: () => activeAlarms(pressurizer.readout()).length > 0,
    pressure: pressurizer.pressure,
    readout: (): PrimaryReadout => {
      const vessel = pressurizer.readout()
      return {
        ...vessel,
        pressureControl,
        pressureSetpoint: pressureSetpoint(coolantAverage(loop)),
        alarms: activeAlarms(vessel),
        coolantAverage: coolantAverage(loop),
        hotLeg: loop.hot,
        coldLeg: loop.cold,
        fuel: loop.fuel,
        pumps: [...pumps],
        residualHeatRemoval,
        residualHeatRemovalBlocked:
          !residualHeatRemoval && residualHeatRemovalBlock(vessel.pressure, coolantAverage(loop)) !== null,
        flow: loop.flow * 100,
        heat,
        energy,
      }
    },
  }
}

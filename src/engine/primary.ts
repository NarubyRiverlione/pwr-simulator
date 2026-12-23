/**
 * The primary loop as the engine uses it: the pumps and residual heat removal the operator switches, the loop they
 * drive and the energy totals. Commands answer with a refusal reason, or null when accepted.
 */
import { interimHeatSinkPower } from "./interimHeatSink.ts"
import { coolantAverage, loopAtRest, loopCapacity, PUMP_COUNT, PUMP_HEAT_MW, stepLoop } from "./loop.ts"
import type { Heat, LoopState } from "./loop.ts"
import type { PlantState } from "./presets.ts"
import { residualHeatRemovalBlock, residualHeatRemovalPower } from "./rhr.ts"

// bar
const PUMP_MIN_PRESSURE = 25

export type PrimaryReadout = Pick<
  PlantState,
  "coolantAverage" | "hotLeg" | "coldLeg" | "fuel" | "pumps" | "residualHeatRemoval" | "energy"
> & {
  // Coolant flow in percent of full flow
  readonly flow: number
  readonly residualHeatRemovalBlocked: boolean
  // MW at the last step
  readonly heat: Heat
}

const NO_HEAT: Heat = { pumps: 0, residualHeatRemoval: 0, heatSink: 0 }

export function createPrimaryLoop(start: PlantState) {
  const pumps = [...start.pumps]
  const running = () => pumps.filter(Boolean).length
  let residualHeatRemoval = start.residualHeatRemoval
  let loop: LoopState = loopAtRest(start.coolantAverage, start.fuel, running())
  let energy = { ...start.energy }
  let heat = NO_HEAT

  return {
    // Pressure in bar comes from the preset until the pressurizer sets it
    step: (pressure: number, dt: number) => {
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
      energy = {
        added: energy.added + heat.pumps * dt,
        removed: energy.removed + (heat.residualHeatRemoval + heat.heatSink) * dt,
        stored: energy.stored + stored,
      }
    },
    switchPump: (pump: number, on: boolean, pressure: number): string | null => {
      if (!Number.isInteger(pump) || pump < 0 || pump >= PUMP_COUNT)
        return `No reactor coolant pump ${pump + 1}`
      if (on && !pumps[pump] && pressure < PUMP_MIN_PRESSURE)
        return `Pump ${pump + 1} start refused: pressure below ${PUMP_MIN_PRESSURE} bar`
      pumps[pump] = on
      return null
    },
    switchResidualHeatRemoval: (on: boolean, pressure: number): string | null => {
      const block = residualHeatRemovalBlock(pressure, coolantAverage(loop))
      if (on && !residualHeatRemoval && block) return `Residual heat removal refused: ${block}`
      residualHeatRemoval = on
      return null
    },
    coolant: () => coolantAverage(loop),
    fuel: () => loop.fuel,
    running: (pump: number) => pumps[pump] === true,
    inService: () => residualHeatRemoval,
    readout: (pressure: number): PrimaryReadout => ({
      coolantAverage: coolantAverage(loop),
      hotLeg: loop.hot,
      coldLeg: loop.cold,
      fuel: loop.fuel,
      pumps: [...pumps],
      residualHeatRemoval,
      residualHeatRemovalBlocked:
        !residualHeatRemoval && residualHeatRemovalBlock(pressure, coolantAverage(loop)) !== null,
      flow: loop.flow * 100,
      heat,
      energy,
    }),
  }
}

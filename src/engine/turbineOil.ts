/**
 * The oil of the turbine (ADR 0020): the lube oil pump, which supplies the bearings and the control oil of the valves,
 * and the jacking oil pump, which lifts the rotor at low speed. Each pressure runs up and down with its pump in a fixed
 * time: it is a reading and no calculation. Jacking oil needs the lube oil pump, which is a protection: without it the
 * switch is off.
 */
import { approach } from "./approach.ts"

// bar gauge on the bearings and bar of the lift oil
const LUBE_OIL_PRESSURE = 1.1 // (A)
const JACKING_OIL_PRESSURE = 90 // (A)
// Seconds from nothing to the full pressure and back. The jacking oil pump pushes a fixed volume, so its oil is quick
const LUBE_OIL_SECONDS = { up: 5, down: 10 } // (A)
const JACKING_OIL_SECONDS = { up: 3, down: 3 } // (A)

export type TurbineOilStart = { readonly lubeOilPump: boolean; readonly jackingOilPump: boolean }

export type TurbineOilReadout = TurbineOilStart & {
  // bar
  readonly lubeOilPressure: number
  readonly jackingOilPressure: number
}

// Takes which pumps run at the start, and where it logs what was switched
export function createTurbineOil(start: TurbineOilStart, record: (text: string) => void = () => undefined) {
  let lube = start.lubeOilPump
  let jacking = start.jackingOilPump
  let lubePressure = lube ? LUBE_OIL_PRESSURE : 0
  let jackingPressure = jacking ? JACKING_OIL_PRESSURE : 0
  return {
    switchLubeOilPump: (on: boolean): null => {
      if (on === lube) return null
      lube = on
      record(`${on ? "Started" : "Stopped"} lube oil pump`)
      if (!lube && jacking) {
        jacking = false
        record("Jacking oil pump stopped: lube oil pump off")
      }
      return null
    },
    // Answers with a refusal reason, or null when accepted
    switchJackingOilPump: (on: boolean): string | null => {
      if (on === jacking) return null
      if (on && !lube) return "Jacking oil pump start refused: lube oil pump off"
      jacking = on
      record(`${on ? "Started" : "Stopped"} jacking oil pump`)
      return null
    },
    step: (seconds: number): void => {
      const lubeRate = LUBE_OIL_PRESSURE / (lube ? LUBE_OIL_SECONDS.up : LUBE_OIL_SECONDS.down)
      const jackingRate = JACKING_OIL_PRESSURE / (jacking ? JACKING_OIL_SECONDS.up : JACKING_OIL_SECONDS.down)
      lubePressure = approach(lubePressure, lube ? LUBE_OIL_PRESSURE : 0, lubeRate * seconds)
      jackingPressure = approach(jackingPressure, jacking ? JACKING_OIL_PRESSURE : 0, jackingRate * seconds)
    },
    readout: (): TurbineOilReadout => ({
      lubeOilPump: lube,
      jackingOilPump: jacking,
      lubeOilPressure: lubePressure,
      jackingOilPressure: jackingPressure,
    }),
  }
}

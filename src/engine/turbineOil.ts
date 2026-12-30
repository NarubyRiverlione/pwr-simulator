/**
 * The oil of the turbine (ADR 0020): the lube oil pump, which supplies the bearings and the control oil of the valves,
 * and the jacking oil pump, which lifts the rotor at low speed. Each pressure comes and goes with its pump: it is a
 * reading and no calculation. Jacking oil needs the lube oil pump, which is a protection: without it the switch is off.
 */

// bar gauge on the bearings and bar of the lift oil
const LUBE_OIL_PRESSURE = 1.1 // (A)
const JACKING_OIL_PRESSURE = 90 // (A)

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
    readout: (): TurbineOilReadout => ({
      lubeOilPump: lube,
      jackingOilPump: jacking,
      lubeOilPressure: lube ? LUBE_OIL_PRESSURE : 0,
      jackingOilPressure: jacking ? JACKING_OIL_PRESSURE : 0,
    }),
  }
}

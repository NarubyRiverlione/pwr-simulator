/**
 * The three condensate pumps, which take the water out of the hotwell (ADR 0015). What they can pass together is the
 * most the feedwater draws and reject takes, the feedwater first. They run at a fixed speed, start and stop at once and
 * can always be switched on; without water in front of them they pass nothing.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"

const PUMP_COUNT = 3
// kg/s of one pump: half of full-load flow (A)
const PUMP_FLOW = 0.5 * FULL_LOAD_STEAM // (A)

export type CondensatePumpsReadout = { readonly condensatePumps: readonly boolean[] }

// Pumps are numbered from 0
const isPump = (pump: number) => Number.isInteger(pump) && pump >= 0 && pump < PUMP_COUNT

export function createCondensatePumps(start: readonly boolean[]) {
  const pumps = [...start]
  return {
    switchPump: (pump: number, on: boolean): string | null => {
      if (!isPump(pump)) return `No condensate pump ${pump + 1}`
      pumps[pump] = on
      return null
    },
    running: (pump: number) => pumps[pump] === true,
    // kg/s
    capacity: () => pumps.filter(Boolean).length * PUMP_FLOW,
    readout: (): CondensatePumpsReadout => ({ condensatePumps: [...pumps] }),
  }
}

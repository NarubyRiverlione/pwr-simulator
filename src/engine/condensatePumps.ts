/**
 * The three condensate pumps, which take the water out of the hotwell (ADR 0015). What they can pass together is the
 * most the deaerator valve and reject get, the deaerator first.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { createPumpSet } from "./pumpSet.ts"

// kg/s of one pump: half of full-load flow (A)
const PUMP_FLOW = 0.5 * FULL_LOAD_STEAM // (A)

export type CondensatePumpsReadout = { readonly condensatePumps: readonly boolean[] }

export function createCondensatePumps(start: readonly boolean[]) {
  const { states, ...pumps } = createPumpSet("condensate pump", PUMP_FLOW, start)
  return { ...pumps, readout: (): CondensatePumpsReadout => ({ condensatePumps: states() }) }
}

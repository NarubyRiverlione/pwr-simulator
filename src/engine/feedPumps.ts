/**
 * The two feed pumps, which take the water out of the deaerator (ADR 0015). What they can pass together is the most the
 * steam generators get on the main path.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { createPumpSet } from "./pumpSet.ts"

// kg/s of one pump: 67 % of full-load flow, the size at Sequoyah
const PUMP_FLOW = 0.67 * FULL_LOAD_STEAM

export type FeedPumpsReadout = { readonly feedPumps: readonly boolean[] }

export function createFeedPumps(start: readonly boolean[]) {
  const { states, ...pumps } = createPumpSet("feed pump", PUMP_FLOW, start)
  return { ...pumps, readout: (): FeedPumpsReadout => ({ feedPumps: states() }) }
}

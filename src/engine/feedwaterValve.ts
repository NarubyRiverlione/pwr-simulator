/**
 * The feedwater valve: how much water of the feed pumps goes into the steam generators (ADR 0015). It is set by hand
 * with a knob, and its flow is in proportion to its opening, whatever the steam pressure. What it asks is asked at every
 * step, so that the feed pumps and the deaerator can give less.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { createKnobLog } from "./knobLog.ts"

// kg/s through the valve fully open: a fifth more than full load (A)
export const FEEDWATER_VALVE_FLOW = 1.2 * FULL_LOAD_STEAM // (A)

export type FeedwaterValveReadout = {
  // Percent open
  readonly feedwaterValveOpening: number
}

// Takes the percent it starts open, which need not be on a step of the knob
export function createFeedwaterValve(start: number, record: (text: string) => void = () => undefined) {
  let opening = start
  const log = createKnobLog(record)
  const openingNow = () => opening

  return {
    // kg/s it asks of the feed pumps
    demand: () => (opening / 100) * FEEDWATER_VALVE_FLOW,
    // Answers with a refusal reason, or null when accepted. Held means the knob is still turning
    setOpening: (percent: number, held = false): string | null => {
      if (!(percent >= 0 && percent <= 100)) return "Feedwater valve refused: not from 0 to 100 %"
      const apply = () => {
        opening = percent
      }
      log.change(openingNow, () => `Feedwater valve set to ${opening.toFixed(1)} %`, apply, held)
      return null
    },
    release: log.release,
    readout: (): FeedwaterValveReadout => ({ feedwaterValveOpening: opening }),
  }
}

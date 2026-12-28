/**
 * The feedwater valve: how much water of the feed pumps goes into the steam generators (ADR 0015). It is automatic or
 * manual (ADR 0016): in automatic it opens to the flow level control asks of it, and is shut while no feed pump runs; in
 * manual it is set with a knob. Its flow is in proportion to its opening, whatever the steam pressure. What it asks is
 * asked at every step, so that the feed pumps and the deaerator can give less.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"
import { createKnobLog } from "./knobLog.ts"

// kg/s through the valve fully open: a fifth more than full load (A)
export const FEEDWATER_VALVE_FLOW = 1.2 * FULL_LOAD_STEAM // (A)
// Seconds the valve takes in automatic for its full travel (A)
const TRAVEL_TIME = 5 // (A)

export type FeedwaterValveMode = "automatic" | "manual"

export type FeedwaterValveReadout = {
  // Percent open
  readonly feedwaterValveOpening: number
  readonly feedwaterValveMode: FeedwaterValveMode
}

// Takes the percent it starts open, which need not be on a step of the knob
export function createFeedwaterValve(start: number, record: (text: string) => void = () => undefined) {
  let opening = start
  let mode: FeedwaterValveMode = "automatic"
  const log = createKnobLog(record)
  const openingNow = () => opening

  return {
    // kg/s it asks of the feed pumps
    demand: () => (opening / 100) * FEEDWATER_VALVE_FLOW,
    mode: () => mode,
    // The opening stays where it is at a switch
    setMode: (next: FeedwaterValveMode) => {
      if (next === mode) return
      log.release()
      mode = next
      record(`Feedwater valve ${mode}`)
    },
    // In automatic, moves towards the kg/s asked of it over dt seconds; without a running feed pump it shuts
    step: (asked: number, pumping: boolean, dt: number) => {
      if (mode !== "automatic") return
      const wanted = pumping ? Math.min(Math.max((asked / FEEDWATER_VALVE_FLOW) * 100, 0), 100) : 0
      const travel = (100 * dt) / TRAVEL_TIME
      opening += Math.min(Math.max(wanted - opening, -travel), travel)
    },
    // Answers with a refusal reason, or null when accepted. Held means the knob is still turning
    setOpening: (percent: number, held = false): string | null => {
      if (mode !== "manual") return "Feedwater valve refused: the valve is in automatic"
      if (!(percent >= 0 && percent <= 100)) return "Feedwater valve refused: not from 0 to 100 %"
      const apply = () => {
        opening = percent
      }
      log.change(openingNow, () => `Feedwater valve set to ${opening.toFixed(1)} %`, apply, held)
      return null
    },
    release: log.release,
    // At a trip: shut at once, and what was set by hand is lost, so that nothing springs back
    shut: () => {
      log.release()
      opening = 0
    },
    readout: (): FeedwaterValveReadout => ({
      feedwaterValveOpening: opening,
      feedwaterValveMode: mode,
    }),
  }
}

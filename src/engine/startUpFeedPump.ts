/**
 * The start-up feed pump, electric, from the condensate storage tank straight to the steam generators, past the deaerator
 * and the heater, so that its water is as cold as the tank (ADR 0015). It is on or off, and its flow is set by hand with a
 * knob. What it gives is asked of it at every step, so that the tank and the steam generators can give less.
 */
import { createKnobLog } from "./knobLog.ts"

// kg/s it can be set to at most (A)
export const START_UP_FEED_MOST = 30 // (A)

export type StartUpFeedReadout = {
  readonly startUpFeedPump: boolean
  // kg/s set on the knob, whether the pump runs or not
  readonly startUpFeedSetting: number
}

// Takes whether it runs and the kg/s set at the start, which need not be on a step of the knob
export function createStartUpFeedPump(
  on: boolean,
  record: (text: string) => void = () => undefined,
  start = 0,
) {
  let running = on
  let setting = start
  const log = createKnobLog(record)
  const settingNow = () => setting

  return {
    switch: (next: boolean) => {
      running = next
    },
    running: () => running,
    // kg/s it asks of the tank
    demand: () => (running ? setting : 0),
    // Answers with a refusal reason, or null when accepted. Held means the knob is still turning
    setFlow: (flow: number, held = false): string | null => {
      if (!(flow >= 0 && flow <= START_UP_FEED_MOST))
        return `Start-up feed flow refused: not from 0 to ${START_UP_FEED_MOST} kg/s`
      const apply = () => {
        setting = flow
      }
      log.change(settingNow, () => `Start-up feed flow set to ${setting.toFixed(1)} kg/s`, apply, held)
      return null
    },
    release: log.release,
    readout: (): StartUpFeedReadout => ({ startUpFeedPump: running, startUpFeedSetting: setting }),
  }
}

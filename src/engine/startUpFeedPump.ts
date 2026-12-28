/**
 * The start-up feed pump, electric, from the condensate storage tank straight to the steam generators, past the deaerator
 * and the heater, so that its water is as cold as the tank (ADR 0015). It is on or off, and its flow is automatic or manual
 * (ADR 0016): in automatic it takes what level control asks and the other path does not give, in manual it is set with a
 * knob. What it gives is asked of it at every step, so that the tank and the steam generators can give less.
 */
import { createKnobLog } from "./knobLog.ts"

// kg/s it can be set to at most (A)
export const START_UP_FEED_MOST = 30 // (A)

// kg/s below which what is left for the pump is rounding and no flow
const NOTHING = 1e-9

export type StartUpFeedMode = "automatic" | "manual"

export type StartUpFeedReadout = {
  readonly startUpFeedPump: boolean
  // kg/s set: on the knob whether the pump runs or not, in automatic by level control
  readonly startUpFeedSetting: number
  readonly startUpFeedMode: StartUpFeedMode
}

// Takes whether it runs and the kg/s set at the start, which need not be on a step of the knob
export function createStartUpFeedPump(
  on: boolean,
  record: (text: string) => void = () => undefined,
  start = 0,
) {
  let running = on
  let setting = start
  let mode: StartUpFeedMode = "automatic"
  const log = createKnobLog(record)
  const settingNow = () => setting

  return {
    switch: (next: boolean) => {
      running = next
    },
    running: () => running,
    // kg/s it asks of the tank
    demand: () => (running ? setting : 0),
    mode: () => mode,
    // The setting stays where it is at a switch
    setMode: (next: StartUpFeedMode) => {
      if (next === mode) return
      log.release()
      mode = next
      record(`Start-up feed flow ${mode}`)
    },
    // In automatic, takes the kg/s left for it, as far as it can give; a stopped pump is set to nothing
    step: (left: number) => {
      if (mode !== "automatic") return
      setting = running && left > NOTHING ? Math.min(left, START_UP_FEED_MOST) : 0
    },
    // Answers with a refusal reason, or null when accepted. Held means the knob is still turning
    setFlow: (flow: number, held = false): string | null => {
      if (mode !== "manual") return "Start-up feed flow refused: the flow is in automatic"
      if (!(flow >= 0 && flow <= START_UP_FEED_MOST))
        return `Start-up feed flow refused: not from 0 to ${START_UP_FEED_MOST} kg/s`
      const apply = () => {
        setting = flow
      }
      log.change(settingNow, () => `Start-up feed flow set to ${setting.toFixed(1)} kg/s`, apply, held)
      return null
    },
    release: log.release,
    readout: (): StartUpFeedReadout => ({
      startUpFeedPump: running,
      startUpFeedSetting: setting,
      startUpFeedMode: mode,
    }),
  }
}

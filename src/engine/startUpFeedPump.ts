/**
 * The start-up feed pump, electric, from the condensate storage tank straight to the steam generators, past the deaerator
 * and the heater, so that its water is as cold as the tank (ADR 0015). Its switch is off, standby or on (ADR 0016): on standby
 * it starts when the feedwater is lost and then runs until the operator switches it, so its switch and whether it runs are
 * two things. Its flow is automatic or manual: in automatic it takes what level control asks and the other path does not give, in manual it is set with a
 * knob. What it gives is asked of it at every step, so that the tank and the steam generators can give less.
 */
import { createKnobLog } from "./knobLog.ts"

// kg/s it can be set to at most (A)
export const START_UP_FEED_MOST = 30 // (A)

// kg/s below which what is left for the pump is rounding and no flow
const NOTHING = 1e-9

export type StartUpFeedMode = "automatic" | "manual"

export type StartUpFeedSwitch = "off" | "standby" | "on"

// What may start it, or ask for its automatic flow
export type StartUpFeedWatch = {
  // Steam generator level below that of the low level scram
  readonly levelLow: boolean
  // The trip on deaerator level has just stopped a running feed pump
  readonly feedPumpsLost: boolean
  // The trip on high level stands
  readonly levelHigh: boolean
}

export type StartUpFeedReadout = {
  // Whether it runs: on, or started from standby
  readonly startUpFeedPump: boolean
  readonly startUpFeedSwitch: StartUpFeedSwitch
  // kg/s set: on the knob whether the pump runs or not, in automatic by level control
  readonly startUpFeedSetting: number
  readonly startUpFeedMode: StartUpFeedMode
}

// Takes its switch and the kg/s set at the start, which need not be on a step of the knob
export function createStartUpFeedPump(
  initial: StartUpFeedSwitch,
  record: (text: string) => void = () => undefined,
  start = 0,
) {
  let position = initial
  // Started from standby
  let started = false
  let wasLow = false
  const running = () => position === "on" || started
  let setting = start
  let mode: StartUpFeedMode = "automatic"
  const log = createKnobLog(record)
  const settingNow = () => setting

  // Whether the level has dropped low since it was last asked
  const levelDropped = (levelLow: boolean) => {
    const dropped = levelLow && !wasLow
    wasLow = levelLow
    return dropped
  }

  // Starts it from standby if the feedwater is lost; says whether it did
  const startFromStandby = ({ levelLow, feedPumpsLost }: StartUpFeedWatch) => {
    if (!(levelLow || feedPumpsLost)) return false
    started = true
    record("Start-up feed pump started from standby")
    return true
  }

  return {
    switch: (next: StartUpFeedSwitch) => {
      // Choosing the position it is in leaves a pump started from standby running
      if (next === position) return
      position = next
      started = false
    },
    position: () => position,
    running,
    // The trip on high level: a running pump stops and stands by
    trip: () => {
      if (!running()) return
      position = "standby"
      started = false
    },
    // Says whether its flow has to go to automatic: at a start from standby, and as the level of a running pump drops low
    watch: (seen: StartUpFeedWatch): boolean => {
      const dropped = levelDropped(seen.levelLow)
      if (seen.levelHigh) return false
      if (position !== "standby" || started) return dropped && running()
      return startFromStandby(seen)
    },
    // kg/s it asks of the tank
    demand: () => (running() ? setting : 0),
    mode: () => mode,
    // Answers with a refusal reason, or null when accepted. The setting stays where it is at a switch
    setMode: (next: StartUpFeedMode): string | null => {
      if (position === "off") return "Start-up feed flow mode refused: the pump is off"
      if (next === mode) return null
      log.release()
      mode = next
      record(`Start-up feed flow ${mode}`)
      return null
    },
    // In automatic, takes the kg/s left for it, as far as it can give; a stopped pump is set to nothing
    step: (left: number) => {
      if (mode !== "automatic") return
      setting = running() && left > NOTHING ? Math.min(left, START_UP_FEED_MOST) : 0
    },
    // Answers with a refusal reason, or null when accepted. Held means the knob is still turning
    setFlow: (flow: number, held = false): string | null => {
      if (position === "off") return "Start-up feed flow refused: the pump is off"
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
      startUpFeedPump: running(),
      startUpFeedSwitch: position,
      startUpFeedSetting: setting,
      startUpFeedMode: mode,
    }),
  }
}

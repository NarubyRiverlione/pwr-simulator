/**
 * The engine: a plain step of plant time behind commands and snapshots (ADR 0001, 0008).
 * No React and no knowledge of the board; a lint rule enforces that. Physics follows in later issues.
 */
import { PRESET_NAMES, PRESETS } from "./presets.ts"
import type { PlantState, PresetId } from "./presets.ts"

// One step of plant time in seconds (spec: 0.1 s)
export const STEP_SECONDS = 0.1

// Seconds of plant time per real second; 0 is paused
export const PLAYBACK_SPEEDS = [0, 1, 10, 60, 300] as const

export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]

export type Command =
  | { readonly type: "setSpeed"; readonly speed: PlaybackSpeed }
  | { readonly type: "loadPreset"; readonly preset: PresetId }

export type CommandResult = { readonly ok: true } | { readonly ok: false; readonly reason: string }

export type LogEntry = {
  // Plant time in seconds
  readonly time: number
  // Playback entries are about the session, not the plant
  readonly kind: "playback" | "action"
  readonly text: string
}

export type Snapshot = PlantState & {
  // Plant time in seconds since the preset was loaded
  readonly plantTime: number
  readonly speed: PlaybackSpeed
  readonly preset: PresetId
  readonly log: readonly LogEntry[]
}

export type Engine = {
  // A refused command changes nothing
  send: (command: Command) => CommandResult
  step: () => void
  speed: () => PlaybackSpeed
  // A complete copy: changing it does not change the engine
  snapshot: () => Snapshot
}

const OK: CommandResult = { ok: true }

const refuse = (reason: string): CommandResult => ({ ok: false, reason })

export function createEngine(initial: PresetId = "cold-shutdown"): Engine {
  let preset = initial
  let plant = PRESETS[initial]
  let steps = 0
  let speed: PlaybackSpeed = 0
  let log: LogEntry[] = []

  // Derived from the step count so repeated addition of 0.1 does not drift
  const plantTime = () => steps * STEP_SECONDS

  const record = (kind: LogEntry["kind"], text: string) => {
    log = [...log, { time: plantTime(), kind, text }]
  }

  const setSpeed = (next: PlaybackSpeed): CommandResult => {
    if (!PLAYBACK_SPEEDS.includes(next)) return refuse(`No playback speed ${next}`)
    if (next === speed) return OK
    speed = next
    record("playback", next === 0 ? "Paused" : `Playback ${next}×`)
    return OK
  }

  const loadPreset = (next: PresetId): CommandResult => {
    if (!Object.keys(PRESETS).includes(next)) return refuse(`No preset ${next}`)
    preset = next
    plant = PRESETS[next]
    steps = 0
    speed = 0
    log = []
    record("action", `Loaded preset: ${PRESET_NAMES[next]}`)
    return OK
  }

  return {
    send: (command) => {
      switch (command.type) {
        case "setSpeed":
          return setSpeed(command.speed)
        case "loadPreset":
          return loadPreset(command.preset)
        default:
          return refuse("Unknown command")
      }
    },
    step: () => {
      steps += 1
    },
    speed: () => speed,
    snapshot: () => structuredClone({ ...plant, plantTime: plantTime(), speed, preset, log }),
  }
}

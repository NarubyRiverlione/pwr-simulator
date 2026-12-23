/**
 * The engine: a plain step of plant time behind commands and snapshots (ADR 0001, 0008).
 * No React and no knowledge of the board; a lint rule enforces that. The rod drive, the core and the primary loop have
 * their own modules.
 */
import { createCore } from "./core/core.ts"
import type { CoreSnapshot } from "./core/core.ts"
import { PRESET_NAMES, PRESETS } from "./presets.ts"
import type { PlantState, PresetId } from "./presets.ts"
import { createPrimaryLoop } from "./primary.ts"
import type { PrimaryReadout } from "./primary.ts"
import { createRodDrive } from "./rods/drive.ts"
import type { RodSelection, RodSnapshot } from "./rods/drive.ts"
import type { Direction } from "./rods/sequence.ts"

// One step of plant time in seconds (spec: 0.1 s)
export const STEP_SECONDS = 0.1

// Seconds of plant time per real second; 0 is paused
export const PLAYBACK_SPEEDS = [0, 1, 10, 60, 300] as const

export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]

export type Command =
  | { readonly type: "setSpeed"; readonly speed: PlaybackSpeed }
  | { readonly type: "loadPreset"; readonly preset: PresetId }
  | { readonly type: "selectRods"; readonly selection: RodSelection }
  // The lever is held until it is released
  | { readonly type: "moveRods"; readonly direction: Direction }
  | { readonly type: "releaseRods" }
  // Pumps are numbered from 0
  | { readonly type: "switchPump"; readonly pump: number; readonly on: boolean }
  | { readonly type: "switchResidualHeatRemoval"; readonly on: boolean }
  | { readonly type: "switchPressureControl"; readonly on: boolean }

export type CommandResult = { readonly ok: true } | { readonly ok: false; readonly reason: string }

export type LogEntry = {
  // Plant time in seconds
  readonly time: number
  // Playback entries are about the session, not the plant
  readonly kind: "playback" | "action"
  readonly text: string
}

export type Snapshot = PlantState &
  RodSnapshot &
  PrimaryReadout &
  CoreSnapshot & {
    // Why something is blocked or was refused; empty when there is nothing to report
    readonly status: readonly string[]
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
  let primary = createPrimaryLoop(plant)
  let steps = 0
  let speed: PlaybackSpeed = 0
  let log: LogEntry[] = []
  let refusal: string | null = null

  // Derived from the step count so repeated addition of 0.1 does not drift
  const plantTime = () => steps * STEP_SECONDS

  const record = (kind: LogEntry["kind"], text: string) => {
    log = [...log, { time: plantTime(), kind, text }]
  }

  const createRods = () => createRodDrive(plant.rods, (text) => record("action", text))
  let rods = createRods()
  let core = createCore(plant)

  // The status shows why the last command was refused, until the next one is accepted
  const noted = (result: CommandResult): CommandResult => {
    refusal = result.ok ? null : result.reason
    return result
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
    primary = createPrimaryLoop(plant)
    steps = 0
    speed = 0
    log = []
    refusal = null
    rods = createRods()
    core = createCore(plant)
    record("action", `Loaded preset: ${PRESET_NAMES[next]}`)
    return OK
  }

  // The preset with the values that are live by now
  const live = (): PlantState => ({
    ...plant,
    coolantAverage: primary.coolant(),
    fuel: primary.fuel(),
    pressure: primary.pressure(),
  })

  // Passes on what the equipment answered; only a change of state is logged
  const switched = (reason: string | null, changed: boolean, text: string): CommandResult => {
    if (reason !== null) return refuse(reason)
    if (changed) record("action", text)
    return OK
  }

  const switchPump = (pump: number, on: boolean): CommandResult => {
    const changed = primary.running(pump) !== on
    const reason = primary.switchPump(pump, on)
    return switched(reason, changed, `${on ? "Started" : "Stopped"} reactor coolant pump ${pump + 1}`)
  }

  const switchResidualHeatRemoval = (on: boolean): CommandResult => {
    const changed = primary.inService() !== on
    const reason = primary.switchResidualHeatRemoval(on)
    return switched(reason, changed, `Residual heat removal ${on ? "on" : "off"}`)
  }

  const switchPressureControl = (on: boolean): CommandResult => {
    const changed = primary.controlling() !== on
    primary.switchPressureControl(on)
    return switched(null, changed, `Pressure control ${on ? "on" : "off"}`)
  }

  return {
    send: (command) => {
      switch (command.type) {
        case "setSpeed":
          return setSpeed(command.speed)
        case "loadPreset":
          return loadPreset(command.preset)
        case "selectRods":
          return noted(rods.select(command.selection))
        case "moveRods":
          return noted(rods.move(command.direction, live()))
        case "releaseRods":
          return rods.release()
        case "switchPump":
          return noted(switchPump(command.pump, command.on))
        case "switchResidualHeatRemoval":
          return noted(switchResidualHeatRemoval(command.on))
        case "switchPressureControl":
          return noted(switchPressureControl(command.on))
        default:
          return refuse("Unknown command")
      }
    },
    step: () => {
      steps += 1
      rods.step(live())
      primary.step(STEP_SECONDS)
      core.step({ ...live(), rods: rods.snapshot().rods }, STEP_SECONDS)
    },
    speed: () => speed,
    snapshot: () => {
      const status = [...new Set([...rods.blocks(live()), ...(refusal === null ? [] : [refusal])])]
      const own = { status, plantTime: plantTime(), speed, preset, log }
      const readings = { ...primary.readout(), ...rods.snapshot(), ...core.snapshot() }
      return structuredClone({ ...plant, ...readings, ...own })
    },
  }
}

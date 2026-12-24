/**
 * The headless scenario runner: drives the engine through commands and snapshots only (ADR 0009).
 * Every scenario is checked for invalid numbers, physical ranges, energy balance and, unless it says otherwise,
 * the same result at every playback speed.
 */
import { isDeepStrictEqual } from "node:util"
import { createClock, createEngine, PLAYBACK_SPEEDS, STEP_SECONDS } from "../src/engine/index.ts"
import type {
  Command,
  CommandResult,
  Engine,
  PlaybackSpeed,
  PresetId,
  Snapshot,
} from "../src/engine/index.ts"

export type Scenario = {
  readonly preset: PresetId
  // Plant time to run, in whole seconds
  readonly seconds: number
  // The scripted operator: reads a snapshot once every plant second and may send commands
  readonly operate?: (snapshot: Snapshot, send: (command: Command) => CommandResult) => void
  // False steps the engine directly only: for a very long run whose playback speeds a shorter one compares. A list
  // compares only those, for a run whose speeds are shared out over test files that run side by side
  readonly compareSpeeds?: false | readonly PlaybackSpeed[]
}

export type Run = {
  readonly final: Snapshot
  // One snapshot per plant minute, from the start, for recorded runs
  readonly samples: readonly Snapshot[]
}

// Sanity limits, wider than any session limit: water data starts at 20 °C and ends at the critical point
const RANGES = {
  coolantAverage: [20, 374],
  hotLeg: [20, 374],
  coldLeg: [20, 374],
  fuel: [20, 2800],
  pressure: [1, 221],
  // Saturated at the lowest water temperature the engine covers
  steamPressure: [0.02, 221],
} as const

// Energy balance closes within this fraction (spec)
const ENERGY_TOLERANCE = 0.01

// Whether every number in it is finite; written without building lists, as it runs on every snapshot
function finite(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value)
  if (typeof value !== "object" || value === null) return true
  return Object.values(value).every(finite)
}

// Also used by scenarios that step the engine themselves
export function check(start: Snapshot, now: Snapshot): void {
  const fail = (what: string) => {
    throw new Error(`${what} at plant time ${now.plantTime} s`)
  }
  if (!finite(now)) fail("Invalid number")
  // Beyond prompt critical the solver gives nonsense, huge or negative
  for (const name of ["power", "countRate"] as const) if (now[name] < 0) fail(`Negative ${name}`)
  for (const [name, [low, high]] of Object.entries(RANGES)) {
    const value = now[name as keyof typeof RANGES]
    if (value < low || value > high) fail(`${name} ${value} out of range`)
  }
  const added = now.energy.added - start.energy.added
  const removed = now.energy.removed - start.energy.removed
  const stored = now.energy.stored - start.energy.stored
  const scale = Math.max(Math.abs(added), Math.abs(removed), Math.abs(stored))
  if (Math.abs(added - removed - stored) > ENERGY_TOLERANCE * scale) fail("Energy balance does not close")
}

// What must not depend on the playback speed: everything but the speed itself and its log entries
function plantOf({ speed: _speed, log, ...plant }: Snapshot) {
  return { ...plant, log: log.filter((entry) => entry.kind !== "playback") }
}

// Sees each second of the direct run before it is checked, so that a failing one is seen too
export type Observe = (snapshot: Snapshot, second: number) => void

// Without a speed the engine is stepped directly, otherwise through the clock. It yields the snapshot of each second
function* play(
  scenario: Scenario,
  engine: Engine,
  speed?: PlaybackSpeed,
  observe: Observe = () => undefined,
): Generator<Snapshot, void> {
  let steps = 0
  const clock = createClock({
    ...engine,
    step: () => {
      steps += 1
      engine.step()
    },
  })
  const stepsPerSecond = Math.round(1 / STEP_SECONDS)
  let loaded = false
  const send = (command: Command) => {
    loaded ||= command.type === "loadPreset"
    return engine.send(command)
  }
  send({ type: "loadPreset", preset: scenario.preset })
  let start = engine.snapshot()
  let now = start
  observe(now, 0)
  yield now
  for (let second = 0; second < scenario.seconds; second++) {
    loaded = false
    scenario.operate?.(now, send)
    // A newly loaded preset starts a new energy balance
    if (loaded) start = engine.snapshot()
    if (speed === undefined) {
      for (let i = 0; i < stepsPerSecond; i++) engine.step()
    } else {
      // A scram or a new alarm drops the speed partway, so ask again until the whole second has passed
      const target = steps + stepsPerSecond
      while (steps < target) {
        engine.send({ type: "setSpeed", speed })
        clock.advance(((target - steps) * STEP_SECONDS) / speed)
      }
    }
    now = engine.snapshot()
    observe(now, second + 1)
    check(start, now)
    yield now
  }
}

// The playback speeds run in step with the direct run, so that no snapshots have to be kept to compare them.
// The log only grows, so it is compared whole when it has grown and at the end, and otherwise not again
export function runScenario(
  scenario: Scenario,
  makeEngine: () => Engine = createEngine,
  observe?: Observe,
): Run {
  const direct = play(scenario, makeEngine(), undefined, observe)
  const compared = scenario.compareSpeeds ?? PLAYBACK_SPEEDS.filter((s) => s !== 0)
  const speeds = compared === false ? [] : compared
  const others = speeds.map((speed) => ({
    speed,
    run: play(scenario, makeEngine(), speed),
  }))
  const samples: Snapshot[] = []
  let final: Snapshot | undefined
  let second = 0
  let entries = -1
  for (const snapshot of direct) {
    const { log, ...expected } = plantOf(snapshot)
    const grown = log.length !== entries || second === scenario.seconds
    for (const { speed, run } of others) {
      const { log: other, ...plant } = plantOf(run.next().value as Snapshot)
      const same = other.length === log.length && (!grown || isDeepStrictEqual(log, other))
      if (!same || !isDeepStrictEqual(expected, plant))
        throw new Error(`Different result at ${speed}× after ${second} s`)
    }
    entries = log.length
    if (second % 60 === 0) samples.push(snapshot)
    final = snapshot
    second += 1
  }
  return { final: final as Snapshot, samples }
}

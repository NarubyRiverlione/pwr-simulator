/**
 * The headless scenario runner: drives the engine through commands and snapshots only (ADR 0009).
 * Every scenario is checked for invalid numbers, physical ranges, the energy balance of
 * the plant and of the secondary side, and the water and steam balance. A scenario that asks for it is also
 * compared with a replay that changes playback speed every second: one engine steps both, so the replay tests
 * the clock and not the plant, and a few scenarios are enough.
 */
import { isDeepStrictEqual } from "node:util"
import { createClock, createEngine, PLAYBACK_SPEEDS, STEP_SECONDS } from "../src/engine/index.ts"
import type {
  Command,
  CommandResult,
  Engine,
  PlaybackSpeed,
  PowerHistory,
  PresetId,
  Snapshot,
} from "../src/engine/index.ts"

export type Scenario = {
  readonly preset: PresetId
  // Loaded with the preset; without one it starts without xenon
  readonly history?: PowerHistory
  // Plant time to run, in whole seconds
  readonly seconds: number
  // The scripted operator: reads a snapshot once every plant second and may send commands
  readonly operate?: (snapshot: Snapshot, send: (command: Command) => CommandResult) => void
  // Also replays the run at changing playback speeds and compares the two; else the engine is stepped directly only
  readonly compareSpeeds?: true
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

// Energy balance closes within this fraction (spec), and so does the balance of water and steam
const ENERGY_TOLERANCE = 0.01
const WATER_TOLERANCE = 0.01
// MJ by which rounding may leave the secondary balance of a run that has moved almost nothing
const SECONDARY_ROUNDING = 1
// kg by which rounding may leave the water balance of a run that has fed almost nothing
const WATER_ROUNDING = 1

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
  const fed = now.steamWater.fed - start.steamWater.fed
  const steamed = now.steamWater.steamed - start.steamWater.steamed
  const held = now.steamWater.held - start.steamWater.held
  const moved = Math.max(Math.abs(fed), Math.abs(steamed), Math.abs(held))
  if (Math.abs(fed - steamed - held) > WATER_TOLERANCE * moved + WATER_ROUNDING)
    fail("Water and steam balance does not close")
  checkCondensate(start, now, fail)
  checkSecondaryEnergy(start, now, fail)
}

// MJ by which the secondary side's balance is off: what came in less what left and what was stored
export function secondaryGap(start: Snapshot, now: Snapshot) {
  const change = (name: keyof Snapshot["secondaryEnergy"]) =>
    now.secondaryEnergy[name] - start.secondaryEnergy[name]
  const into =
    change("primary") +
    change("feedwaterHeating") +
    change("feedPumps") +
    change("makeup") +
    change("startUpFeed")
  const out =
    change("turbine") + change("coolingWater") + change("reject") + change("atmosphere") + change("uncooled")
  const stored = change("stored")
  return { gap: into - out - stored, moved: Math.max(Math.abs(into), Math.abs(out), Math.abs(stored)) }
}

// Primary heat, deaerator heating from outside, feed pumps, makeup and start-up feed against the work to the turbine, cooling water, reject, atmosphere, heat not taken and what is stored
function checkSecondaryEnergy(start: Snapshot, now: Snapshot, fail: (what: string) => void): void {
  const { gap, moved } = secondaryGap(start, now)
  if (Math.abs(gap) > ENERGY_TOLERANCE * moved + SECONDARY_ROUNDING)
    fail("Energy balance of the secondary side does not close")
  checkRotor(start, now, fail)
}

// The work of the steam on the turbine is in the rotor, lost to windage and friction, or with the generator
function checkRotor(start: Snapshot, now: Snapshot, fail: (what: string) => void): void {
  const work = now.secondaryEnergy.turbine - start.secondaryEnergy.turbine
  const stored = now.rotorEnergy.stored - start.rotorEnergy.stored
  const losses = now.rotorEnergy.losses - start.rotorEnergy.losses
  const electrical = now.generatorEnergy.electrical - start.generatorEnergy.electrical
  const generator = now.generatorEnergy.losses - start.generatorEnergy.losses
  const moved = Math.max(Math.abs(work), Math.abs(stored), Math.abs(losses), Math.abs(electrical))
  if (
    Math.abs(work - stored - losses - electrical - generator) >
    ENERGY_TOLERANCE * moved + SECONDARY_ROUNDING
  )
    fail("Energy balance of the rotor does not close")
}

// Steam generators, deaerator, hotwell, tank and what was lost to the atmosphere add up to what was there at the start
function checkCondensate(start: Snapshot, now: Snapshot, fail: (what: string) => void): void {
  const changes = [
    now.steamWater.held - start.steamWater.held,
    now.deaeratorWater - start.deaeratorWater,
    now.condensate.hotwell - start.condensate.hotwell,
    now.condensate.tank - start.condensate.tank,
    now.condensate.lost - start.condensate.lost,
  ]
  const moved = Math.max(...changes.map(Math.abs))
  const gone = changes.reduce((sum, change) => sum + change, 0)
  if (Math.abs(gone) > WATER_TOLERANCE * moved + WATER_ROUNDING)
    fail("Water balance of the plant does not close")
}

// Heat not taken is only for a condenser without cooling water: with a pump running all second it may not grow, or
// the term could take up another fault
function checkUncooled(before: Snapshot, now: Snapshot): void {
  const cooled = before.coolingWaterPumps.includes(true) && now.coolingWaterPumps.includes(true)
  if (cooled && now.secondaryEnergy.uncooled > before.secondaryEnergy.uncooled)
    throw new Error(`Heat not taken with cooling water at plant time ${now.plantTime} s`)
}

// What must not depend on the playback speed: everything but the speed itself
function plantOf({ speed: _speed, ...plant }: Snapshot) {
  return plant
}

// Sees each second of the direct run before it is checked, so that a failing one is seen too
export type Observe = (snapshot: Snapshot, second: number) => void

// The speeds of the replay: each second of plant time runs at the next one, round and round
const REPLAY_SPEEDS = PLAYBACK_SPEEDS.filter((speed) => speed !== 0)
const replaySpeed = (second: number) => REPLAY_SPEEDS[second % REPLAY_SPEEDS.length] as PlaybackSpeed

// The engine is stepped directly, or in a replay through the clock. It yields the snapshot of each second
function* play(
  scenario: Scenario,
  engine: Engine,
  replay = false,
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
  send({ type: "loadPreset", preset: scenario.preset, history: scenario.history })
  let start = engine.snapshot()
  let now = start
  observe(now, 0)
  yield now
  for (let second = 0; second < scenario.seconds; second++) {
    loaded = false
    scenario.operate?.(now, send)
    // A newly loaded preset starts a new energy balance
    if (loaded) start = engine.snapshot()
    const before = loaded ? start : now
    if (!replay) {
      for (let i = 0; i < stepsPerSecond; i++) engine.step()
    } else if (now.end === null) {
      // A session that has ended refuses the speed, which the direct run never sends
      // A scram or a new alarm drops the speed partway, so ask again until the whole second has passed
      const speed = replaySpeed(second)
      const target = steps + stepsPerSecond
      while (steps < target) {
        engine.send({ type: "setSpeed", speed })
        clock.advance(((target - steps) * STEP_SECONDS) / speed)
      }
    }
    now = engine.snapshot()
    observe(now, second + 1)
    check(start, now)
    checkUncooled(before, now)
    yield now
  }
}

// The replay runs in step with the direct run, so that no snapshots have to be kept to compare them.
// The log only grows, so it is compared whole when it has grown and at the end, and otherwise not again
export function runScenario(
  scenario: Scenario,
  makeEngine: () => Engine = createEngine,
  observe?: Observe,
): Run {
  const direct = play(scenario, makeEngine(), false, observe)
  const replay = scenario.compareSpeeds ? play(scenario, makeEngine(), true) : undefined
  const samples: Snapshot[] = []
  let final: Snapshot | undefined
  let second = 0
  let entries = -1
  for (const snapshot of direct) {
    const { log, ...expected } = plantOf(snapshot)
    const grown = log.length !== entries || second === scenario.seconds
    if (replay) {
      const { log: other, ...plant } = plantOf(replay.next().value as Snapshot)
      const same = other.length === log.length && (!grown || isDeepStrictEqual(log, other))
      if (!same || !isDeepStrictEqual(expected, plant))
        throw new Error(`Different result at ${replaySpeed(Math.max(second - 1, 0))}× after ${second} s`)
    }
    entries = log.length
    if (second % 60 === 0) samples.push(snapshot)
    final = snapshot
    second += 1
  }
  return { final: final as Snapshot, samples }
}

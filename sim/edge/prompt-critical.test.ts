import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../../src/engine/index.ts"
import type { Engine, PresetId, RodSelection } from "../../src/engine/index.ts"
import { check } from "../scenario.ts"

// The delayed neutron fraction in pcm: at this reactivity the reactor is prompt critical
const BETA_PCM = 760
// "Well short": this side of half of it
const LIMIT = BETA_PCM / 2

const SHUTDOWN = ["SA", "SB", "SC", "SD", "SE"] as const
const SELECTIONS = ["sequence", "A", "B", "C", "D", ...SHUTDOWN] as const
// Long enough for any bank to travel the whole way, and for the block to hold the reactor long after
const SECONDS = 900
// The same on the fast rod speed, where a bank needs half a minute at most
const FAST_SECONDS = 120

// Holds the lever for so long, then scrams with it still held. Every step is checked, and the highest reactivity
// reached is returned, the rod drop included
function hold(engine: Engine, selection: RodSelection, seconds: number, blocksSourceRange: boolean) {
  // Selecting lets go of the lever that held the rods before
  engine.send({ type: "selectRods", selection })
  engine.send({ type: "moveRods", direction: "out" })
  const start = engine.snapshot()
  let highest = start.reactivity
  let now = start
  for (let step = 0; step < seconds / STEP_SECONDS; step++) {
    engine.step()
    now = engine.snapshot()
    check(start, now)
    highest = Math.max(highest, now.reactivity)
    if (blocksSourceRange && now.blockableScrams.includes("source-range") && now.blockedScrams.length === 0)
      engine.send({ type: "blockScram", scram: "source-range", on: true })
  }
  return { highest, end: now }
}

// A scram while the lever is still held; returns the highest reactivity and the state with the rods in
function drop(engine: Engine) {
  engine.send({ type: "moveRods", direction: "out" })
  engine.send({ type: "scram" })
  const start = engine.snapshot()
  let highest = start.reactivity
  let now = start
  // The drop takes 2.4 s
  for (let step = 0; step < 3 / STEP_SECONDS; step++) {
    engine.step()
    now = engine.snapshot()
    check(start, now)
    highest = Math.max(highest, now.reactivity)
  }
  return { highest, end: now }
}

describe("edge: the fastest rod withdrawal", () => {
  describe.each(["critical", "hot-standby"] satisfies PresetId[])("from %s", (preset) => {
    // An operator who blocks the source range leaves only the period protection
    describe.each([true, false])("source range blocked by hand: %s", (blocks) => {
      it.each(SELECTIONS)("stays well short of prompt critical holding %s", (selection) => {
        const engine = createEngine(preset)
        let highest = engine.snapshot().reactivity
        // Control banks need the shutdown banks out first, pulled the same way
        const first =
          preset === "hot-standby" && !(SHUTDOWN as readonly string[]).includes(selection) ? SHUTDOWN : []
        for (const bank of first) highest = Math.max(highest, hold(engine, bank, 300, blocks).highest)
        const run = hold(engine, selection, SECONDS, blocks)
        const dropped = drop(engine)
        expect(Math.max(highest, run.highest, dropped.highest)).toBeLessThan(LIMIT)
        expect(Object.values(dropped.end.rods).flat()).toEqual(Array(15).fill(0))
      })
    })
  })

  describe.each(["critical", "hot-standby"] satisfies PresetId[])(
    "on the fast rod speed from %s",
    (preset) => {
      // With the source range blocked, only the period protection is left
      it.each(SELECTIONS)("stays well short of prompt critical holding %s", (selection) => {
        const engine = createEngine(preset)
        engine.send({ type: "setRodSpeed", fast: true })
        let highest = engine.snapshot().reactivity
        const first =
          preset === "hot-standby" && !(SHUTDOWN as readonly string[]).includes(selection) ? SHUTDOWN : []
        for (const bank of first) highest = Math.max(highest, hold(engine, bank, 40, true).highest)
        const run = hold(engine, selection, FAST_SECONDS, true)
        const dropped = drop(engine)
        expect(engine.snapshot().fastRods).toBe(true)
        expect(Math.max(highest, run.highest, dropped.highest)).toBeLessThan(LIMIT)
        expect(Object.values(dropped.end.rods).flat()).toEqual(Array(15).fill(0))
      })
    },
  )

  it("is scrammed on a short period on the fast rod speed, which normal speed cannot reach", () => {
    const engine = createEngine("critical")
    engine.send({ type: "setRodSpeed", fast: true })
    const { end } = hold(engine, "sequence", FAST_SECONDS, true)
    expect(end.scram).toBe("short period")
    expect(end.log.map((entry) => entry.text)).toContain("SCRAM: short period")
    expect(Object.values(end.rods).flat()).toEqual(Array(15).fill(0))
  })

  it("reaches the period block, the scram and the whole rod drop with the sequence", () => {
    const engine = createEngine("hot-standby")
    for (const bank of SHUTDOWN) hold(engine, bank, 300, false)
    const { highest, end } = hold(engine, "sequence", SECONDS, false)
    expect(end.log.map((entry) => entry.text)).toEqual(
      expect.arrayContaining(["Alarm: Short period, withdrawal blocked", "SCRAM: source range high"]),
    )
    expect(Object.values(end.rods).flat()).toEqual(Array(15).fill(0))
    // Critical was passed, so the block had something to stop
    expect(highest).toBeGreaterThan(0)
  })
})

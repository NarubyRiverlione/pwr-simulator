import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../../src/engine/index.ts"
import type { Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import type { NamedScenario } from "../scenarios.ts"
import { BYPASS_SHUT_AT, SCENARIOS } from "../scenarios.ts"

// The highest steam pressure of any step of the first run, and the snapshot before the bypass is shut
function run(scenario: NamedScenario) {
  const seen = { peak: 0, safetySteps: 0, before: undefined as Snapshot | undefined }
  let engines = 0
  const { final } = runScenario(
    scenario,
    () => {
      const engine = createEngine()
      if (engines++ > 0) return engine
      let steps = 0
      return {
        ...engine,
        step: () => {
          engine.step()
          steps += 1
          // A snapshot of every step is slow, so only from when the bypass is shut
          if (steps <= BYPASS_SHUT_AT / STEP_SECONDS) return
          const { steamPressure, steamSafetyValvesOpen } = engine.snapshot()
          seen.peak = Math.max(seen.peak, steamPressure)
          seen.safetySteps = Math.max(seen.safetySteps, steamSafetyValvesOpen)
        },
      }
    },
    (snapshot) => {
      if (snapshot.plantTime === BYPASS_SHUT_AT) seen.before = snapshot
    },
  )
  const came = final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")
  return { final, ...seen, before: seen.before as Snapshot, came: came.map((entry) => entry.text) }
}

// An alarm is logged each time it comes on, so each list also shows how often a valve alarm comes on
// An hour of raising power at every playback speed comes first
const LIMIT = 120_000

describe("edge: scram at about 30 % with the bypass shut by hand", () => {
  it(
    "leaves the pressure to the steam relief valves, below the first safety valve",
    () => {
      const { final, before, peak, safetySteps, came } = run(SCENARIOS["scram-bypass-shut"])
      expect(before.power).toBeGreaterThan(29)
      // Measured 79.43 bar
      expect(peak).toBeLessThan(82.7)
      expect(peak).toBeGreaterThan(78.6)
      expect(safetySteps).toBe(0)
      // Decay heat and the pumps keep the valves a little open, and their steam is all that leaves
      expect(final.bypassOpening).toBe(0)
      expect(final.steamReliefValveOpening).toBeGreaterThan(0)
      expect(final.steamFlow).toBeGreaterThan(0)

      expect(came).toEqual([
        "SCRAM: manual",
        // The coolant shrinks after the scram and takes the pressurizer pressure with it
        "Alarm: Pressurizer pressure low",
        // The steam has nowhere else to go
        "Alarm: Steam relief valve open",
        // The pressure hovers at the alarm setpoint while the heaters bring it back
        "Alarm: Pressurizer pressure low",
        // Some 11 t of mostly 30 °C feedwater, refilling the steam generators, takes the pressure below 78.6 bar at 41 s. As
        // the refill tails off, decay heat and the pumps have less water to warm and lift it past 78.6 bar again at 179 s
        "Alarm: Steam relief valve open",
      ])
    },
    LIMIT,
  )
})

describe("edge: the bypass shut by hand at about 30 %", () => {
  it(
    "opens a steam safety valve, which holds the pressure as the reactor settles lower",
    () => {
      const { final, before, peak, safetySteps, came } = run(SCENARIOS["bypass-shut"])
      // 30 % makes about 495 kg/s of steam, 1037 MW over the 2.07 MJ/kg from feedwater at 164 °C: the relief valves
      // alone take at most 316 kg/s at 80.6 bar
      expect(before.steamFlow).toBeGreaterThan(465)
      expect(before.steamFlow).toBeLessThan(525)
      // Bound: at 82.7 bar the first step passes 382 kg/s and the relief valves 325 kg/s, 706 together, more than the
      // heat of 30 % can make. So the pressure falls as soon as the step opens, and passes 82.7 bar only by the rise of
      // that one step of 0.1 s. Measured 82.70 bar
      expect(peak).toBeGreaterThanOrEqual(82.7)
      expect(peak).toBeLessThan(82.8)
      expect(safetySteps).toBe(1)

      // The warmer coolant lowers reactivity: the reactor settles at about 26.5 % with the rods still, and does not scram
      expect(final.scram).toBeNull()
      expect(final.rods).toEqual(before.rods)
      expect(final.power).toBeCloseTo(26.5, 0)
      expect(final.coolantAverage).toBeCloseTo(before.coolantAverage + 1.8, 0)
      // The step stays open, as the pressure settles above the 78.6 bar at which it would close
      expect(final.steamPressure).toBeCloseTo(79, 0)
      expect(final.steamSafetyValvesOpen).toBe(1)

      expect(came).toEqual([
        "Alarm: Steam relief valve open",
        // The coolant swells into the pressurizer as it warms
        "Alarm: Pressurizer pressure high",
        "Alarm: Steam safety valve open",
      ])
    },
    LIMIT,
  )
})

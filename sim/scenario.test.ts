import { describe, expect, it } from "vitest"
import { createEngine } from "../src/engine/index.ts"
import type { Engine, Snapshot } from "../src/engine/index.ts"
import { runScenario } from "./scenario.ts"

// An engine whose snapshots are bent after some plant time, to show what the runner catches
function broken(bend: (snapshot: Snapshot) => Partial<Snapshot>): () => Engine {
  return () => {
    const engine = createEngine()
    return {
      ...engine,
      snapshot: () => {
        const snapshot = engine.snapshot()
        return snapshot.plantTime < 2 ? snapshot : { ...snapshot, ...bend(snapshot) }
      },
    }
  }
}

const scenario = { preset: "hot-standby", seconds: 5 } as const
const replayed = { ...scenario, compareSpeeds: true } as const

describe("scenario runner", () => {
  it("lets the scripted operator read snapshots and send commands", () => {
    const { final } = runScenario({
      ...scenario,
      operate: (snapshot, send) => {
        if (snapshot.plantTime === 3) send({ type: "loadPreset", preset: "critical" })
      },
    })
    expect(final.preset).toBe("critical")
    expect(final.plantTime).toBeCloseTo(2, 9)
  })

  it.each([
    ["an invalid number", () => ({ power: Number.NaN }), /Invalid number/],
    ["an impossible pressure", () => ({ pressure: 0 }), /pressure 0 out of range/],
    ["an impossible temperature", () => ({ hotLeg: 400 }), /hotLeg 400 out of range/],
    ["a negative power", () => ({ power: -1 }), /Negative power/],
    ["a negative count rate", () => ({ countRate: -1 }), /Negative countRate/],
    ["lost energy", () => ({ energy: { added: 100, removed: 0, stored: 98 } }), /Energy balance/],
    ["lost water", () => ({ steamWater: { fed: 100, steamed: 0, held: 0 } }), /Water and steam balance/],
    [
      "water from nowhere",
      () => ({ condensate: { hotwell: 1e6, tank: 0, lost: 0 } }),
      /Water balance of the plant/,
    ],
    [
      "heat lost on the secondary side",
      (s: Snapshot) => ({
        secondaryEnergy: { ...s.secondaryEnergy, primary: s.secondaryEnergy.primary + 100 },
      }),
      /Energy balance of the secondary side/,
    ],
    [
      "heat not taken while cooling water runs",
      (s: Snapshot) => ({
        coolingWaterPumps: [true, false, false, false],
        secondaryEnergy: { ...s.secondaryEnergy, uncooled: s.plantTime / 100 },
      }),
      /Heat not taken with cooling water/,
    ],
    ["a speed-dependent plant", (s: Snapshot) => ({ power: s.speed }), /Different result at 10×/],
  ])("fails on %s", (_name, bend, message) => {
    expect(() => runScenario(replayed, broken(bend))).toThrow(message)
  })

  it.each([10, 60, 300])("replays a scenario at %i× as well", (speed) => {
    const bent = broken((s) => (s.speed === speed ? { power: s.power + 1 } : {}))
    expect(() => runScenario(replayed, bent)).toThrow(`Different result at ${speed}×`)
  })

  it("compares no playback speeds unless the scenario asks for it, and still checks the run", () => {
    const speedDependent = broken((s) => ({ power: s.speed }))
    expect(runScenario(scenario, speedDependent).final.plantTime).toBeCloseTo(5, 9)
    expect(() =>
      runScenario(
        scenario,
        broken(() => ({ power: -1 })),
      ),
    ).toThrow(/Negative power/)
  })

  it("accepts an energy balance within 1 %", () => {
    const energy = { added: 100, removed: 20, stored: 79.5 }
    expect(() =>
      runScenario(
        scenario,
        broken(() => ({ energy })),
      ),
    ).not.toThrow()
  })
})

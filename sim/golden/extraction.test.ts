import { describe, expect, it } from "vitest"
import { secondaryGap } from "../scenario.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS, TRIP_AT_LOW_LOAD } from "../scenarios.ts"
import { createEngine } from "../../src/engine/index.ts"
import type { Engine, Snapshot } from "../../src/engine/index.ts"

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

// kg of water in the whole plant
const water = ({ steamWater, deaeratorWater, condensate }: Snapshot) =>
  steamWater.held + deaeratorWater + condensate.hotwell + condensate.tank + condensate.lost

const bled = ({ turbineStreams }: Snapshot) =>
  Object.values(turbineStreams).reduce((sum, flow) => sum + flow, 0)

// MJ and kg that the balances are off between two snapshots
function closes(before: Snapshot, now: Snapshot) {
  expect(Math.abs(secondaryGap(before, now).gap)).toBeLessThan(1)
  expect(Math.abs(water(now) - water(before))).toBeLessThan(1)
}

// Each second of the run of a turbine trip at 20 % turbine load, from its start
function tripRun() {
  const seen: Snapshot[] = []
  runScenario(SCENARIOS["trip-low-load"], undefined, (s, second) => {
    seen[second] = s
  })
  return seen
}

describe("extraction, separator and drain", () => {
  const seen = tripRun()
  const onLoad = seen[TRIP_AT_LOW_LOAD] as Snapshot

  it("gives the heaters, the deaerator and the drains what goes into the turbine", () => {
    for (const flow of Object.values(onLoad.turbineStreams)) expect(flow).toBeGreaterThan(0)
    expect(bled(onLoad)).toBeCloseTo(onLoad.turbineSteamFlow, 0)
  })

  it("drains 95 % of the moisture of the high pressure exhaust to the deaerator", () => {
    const { separatorDrain, highPressureHeater, deaerator } = onLoad.turbineStreams
    // The exhaust at 20 % load is about 17 % water
    const part = separatorDrain / (onLoad.turbineSteamFlow - highPressureHeater - deaerator)
    expect(part).toBeGreaterThan(0.12)
    expect(part).toBeLessThan(0.2)
  })

  it("warms the feedwater above the deaerator on load, with no heat from outside", () => {
    expect(onLoad.deaeratorHeatingSource).toBe("extraction")
    expect(onLoad.feedwaterHeating).toBe(0)
    expect(onLoad.feedwaterTemperature).toBeGreaterThan(onLoad.deaeratorTemperature + 30)
    expect(onLoad.lowPressureHeaterTemperature).toBeGreaterThan(80)
  })

  it("closes water and energy on load and after a trip", () => {
    closes(seen[0] as Snapshot, onLoad)
    closes(onLoad, seen.at(-1) as Snapshot)
  })

  it("ends at the trip, and the feedwater falls to the deaerator with the lag of the heater", () => {
    const after = (seconds: number) => seen[TRIP_AT_LOW_LOAD + seconds] as Snapshot
    expect(bled(after(1))).toBe(0)
    const above = ({ feedwaterTemperature, deaeratorTemperature }: Snapshot) =>
      feedwaterTemperature - deaeratorTemperature
    // A minute after the trip a third of the difference is left, and after ten nothing
    expect(above(after(60)) / above(onLoad)).toBeGreaterThan(0.25)
    expect(above(after(60)) / above(onLoad)).toBeLessThan(0.5)
    expect(above(after(600))).toBeLessThan(0.1)
  })

  it("closes water and energy on the bypass, where the feedwater is that of the deaerator", () => {
    const engine = createEngine("power-10")
    const before = engine.snapshot()
    const now = run(engine, 600)
    closes(before, now)
    expect(bled(now)).toBe(0)
    expect(now.feedwaterTemperature).toBeCloseTo(now.deaeratorTemperature, 3)
  })
})

describe("the changeover of the deaerator heating", () => {
  it("is by the higher pressure at about 17 % load, without a jump or a flicker", () => {
    const seen: Snapshot[] = []
    runScenario(SCENARIOS["load-up"], undefined, (s, second) => {
      seen[second] = s
    })
    const sources = seen.map((s) => s.deaeratorHeatingSource)
    const changed = sources.indexOf("extraction")
    expect(sources.slice(changed).every((source) => source === "extraction")).toBe(true)
    expect((seen[changed] as Snapshot).turbineLoad).toBeCloseTo(17.5, 0)
    for (let second = 1; second < seen.length; second++) {
      const [before, now] = [seen[second - 1] as Snapshot, seen[second] as Snapshot]
      expect(Math.abs(now.deaeratorTemperature - before.deaeratorTemperature)).toBeLessThan(0.1)
      expect(Math.abs(now.feedwaterTemperature - before.feedwaterTemperature)).toBeLessThan(1)
    }
  }, 120_000)
})

/**
 * The reheater in the running plant (ADR 0023): the switch and its log, the steam it takes beside the turbine, the
 * balances with it off, rising and on, and its end at a turbine trip.
 */
import { describe, expect, it } from "vitest"
import { runScenario, secondaryGap } from "../scenario.ts"
import { LOAD_UP_SECONDS, SCENARIOS } from "../scenarios.ts"
import type { Snapshot } from "../../src/engine/index.ts"

const ON_AT = LOAD_UP_SECONDS
const OFF_AT = ON_AT + 900
const TRIP_AT = OFF_AT + 300
const END = TRIP_AT + 60

// Load up to 60 %, reheater on for a quarter hour, off for five minutes, on again and a trip
function reheaterRun() {
  const base = SCENARIOS["load-up"]
  const seen: Snapshot[] = []
  runScenario(
    {
      ...base,
      seconds: END,
      compareSpeeds: false,
      operate: (s, send) => {
        const second = Math.round(s.plantTime)
        if (second < TRIP_AT) base.operate?.(s, send)
        if (second === ON_AT) send({ type: "switchReheaterSteam", on: true })
        if (second === OFF_AT) send({ type: "switchReheaterSteam", on: false })
        if (second === TRIP_AT - 1) send({ type: "switchReheaterSteam", on: true })
        if (second === TRIP_AT) send({ type: "tripTurbine" })
      },
    },
    undefined,
    (s, second) => {
      seen[second] = s
    },
  )
  return seen
}

// kg of water in the whole plant
const water = ({ steamWater, deaeratorWater, condensate }: Snapshot) =>
  steamWater.held + deaeratorWater + condensate.hotwell + condensate.tank + condensate.lost

function closes(before: Snapshot, now: Snapshot) {
  expect(Math.abs(secondaryGap(before, now).gap)).toBeLessThan(1)
  expect(Math.abs(water(now) - water(before))).toBeLessThan(1)
}

const warned = ({ alarms }: Snapshot) =>
  alarms.some(({ id, state }) => id === "exhaust-moisture-high" && state !== "cleared")

describe("the reheater on load", () => {
  const seen = reheaterRun()
  const at = (second: number) => seen[second] as Snapshot
  const [off, rising, on] = [at(ON_AT), at(ON_AT + 300), at(OFF_AT)]

  it("starts with the switch off and takes no steam", () => {
    expect(off.reheaterSteam).toBe(false)
    expect(off.reheaterFlow).toBe(0)
  })

  it("rises over 10 minutes to 263 °C at the low pressure inlet", () => {
    expect(rising.lowPressureInletTemperature).toBeGreaterThan(
      (off.lowPressureInletTemperature as number) + 30,
    )
    expect(rising.lowPressureInletTemperature).toBeLessThan(250)
    expect(at(ON_AT + 600).lowPressureInletTemperature).toBeCloseTo(263, 0)
    expect(on.lowPressureInletTemperature).toBeCloseTo(263, 1)
  })

  it("takes its steam beside the turbine, without a jump of the turbine load", () => {
    expect(on.reheaterFlow).toBeGreaterThan(100)
    expect(on.steamFlow).toBeGreaterThan(off.steamFlow + 100)
    for (let second = ON_AT + 1; second <= OFF_AT; second++)
      expect(Math.abs(at(second).turbineLoad - at(second - 1).turbineLoad)).toBeLessThan(0.1)
  })

  it("takes over a part of the extraction steam of the high pressure heater", () => {
    expect(on.turbineStreams.highPressureHeater).toBeLessThan(off.turbineStreams.highPressureHeater - 10)
    expect(on.feedwaterTemperature).toBeCloseTo(off.feedwaterTemperature, 0)
  })

  it("dries the exhaust, and the warning ends", () => {
    expect(off.exhaustMoisture).toBeGreaterThan(13)
    expect(warned(off)).toBe(true)
    expect(on.exhaustMoisture).toBeLessThan(10)
    expect(warned(on)).toBe(false)
  })

  it("falls at the same rate when switched off", () => {
    const half = at(OFF_AT + 300)
    expect(half.reheaterFlow).toBeGreaterThan(on.reheaterFlow * 0.3)
    expect(half.reheaterFlow).toBeLessThan(on.reheaterFlow * 0.7)
  })

  it("closes water and energy off, rising and on", () => {
    closes(at(0), off)
    closes(off, rising)
    closes(rising, on)
    closes(on, at(END))
  })

  it("ends at a turbine trip by itself, with the switch left on", () => {
    const after = at(TRIP_AT + 5)
    expect(after.reheaterSteam).toBe(true)
    expect(after.reheaterFlow).toBe(0)
    expect(after.exhaustMoisture).toBeNull()
    expect(after.lowPressureInletTemperature).toBeNull()
    expect(warned(after)).toBe(false)
  })
})

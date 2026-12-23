import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"
import { PUMP_LOST_AT as LOST, SCENARIOS } from "../scenarios.ts"

// What has been seen; reset at the start, as the runner replays the scenario at every speed
type Seen = { before?: Snapshot; alarmed?: Snapshot; scrammed?: Snapshot; margin: number }

// The scenario's operator, watched over the shoulder
function watched(seen: Seen) {
  const { operate } = SCENARIOS["pump-lost"]
  return (snapshot: Snapshot, send: Parameters<NonNullable<typeof operate>>[1]) => {
    const time = snapshot.plantTime
    if (time === 0)
      Object.assign(seen, { before: undefined, alarmed: undefined, scrammed: undefined, margin: Infinity })
    seen.margin = Math.min(seen.margin, snapshot.marginToBoiling)
    if (time === LOST) seen.before = snapshot
    if (time >= LOST) {
      if (snapshot.alarms.some(({ id }) => id === "flow-low")) seen.alarmed ??= snapshot
      if (snapshot.scram !== null) seen.scrammed ??= snapshot
    }
    operate?.(snapshot, send)
  }
}

describe("edge: a pump lost at power", () => {
  it("is alarmed on low flow, then scrammed on it, and stays short of boiling", () => {
    const seen: Seen = { margin: Infinity }
    const { final } = runScenario({ ...SCENARIOS["pump-lost"], operate: watched(seen) })

    expect(seen.before).toMatchObject({ scram: null, alarms: [] })
    expect(seen.before?.power).toBeGreaterThan(95)
    expect(seen.scrammed?.scram).toBe("coolant flow low")
    // Flow is below 90 % some seconds after the pump stops
    expect(seen.scrammed?.plantTime).toBeLessThanOrEqual(LOST + 15)
    expect((seen.alarmed as Snapshot).plantTime).toBeLessThan(seen.scrammed?.plantTime as number)
    expect(seen.margin).toBeGreaterThan(15)
    expect(final.scram).toBe("coolant flow low")
    expect(final.flow).toBeCloseTo(75, 0)
    expect(Object.values(final.rods).flat()).toEqual(Array(15).fill(0))
    const events = final.log.map((entry) => entry.text)
    expect(events.indexOf("Alarm: Coolant flow low")).toBeGreaterThan(-1)
    expect(events.indexOf("SCRAM: coolant flow low")).toBeGreaterThan(
      events.indexOf("Alarm: Coolant flow low"),
    )
    // Over an hour of plant time at every speed, under coverage too
  }, 180_000)
})

import { describe, expect, it } from "vitest"
import type { Command, CommandResult, Snapshot } from "../../src/engine/index.ts"
import { runScenario } from "../scenario.ts"

const STARTUP = ["intermediate-range", "power-range-low"] as const
// Plant time at which pump 1 is lost
const LOST = 3600

// What the operator has seen; reset at the start, as the runner replays the scenario at every speed
type Seen = { before?: Snapshot; alarmed?: Snapshot; scrammed?: Snapshot; margin: number }

// Raises power as in the golden path, then stops a pump and only watches
function operator(seen: Seen) {
  return (snapshot: Snapshot, send: (command: Command) => CommandResult) => {
    const time = snapshot.plantTime
    if (time === 0)
      Object.assign(seen, { before: undefined, alarmed: undefined, scrammed: undefined, margin: Infinity })
    seen.margin = Math.min(seen.margin, snapshot.marginToBoiling)
    if (time >= LOST) {
      if (snapshot.alarms.some(({ id }) => id === "flow-low")) seen.alarmed ??= snapshot
      if (snapshot.scram !== null) seen.scrammed ??= snapshot
      if (time === LOST) {
        seen.before = snapshot
        send({ type: "releaseRods" })
        send({ type: "switchPump", pump: 0, on: false })
      }
      return
    }
    for (const scram of STARTUP)
      if (snapshot.blockableScrams.includes(scram) && !snapshot.blockedScrams.includes(scram))
        send({ type: "blockScram", scram, on: true })
    if (snapshot.rodSelection !== "sequence") send({ type: "selectRods", selection: "sequence" })
    const target = Math.min(3 * (100 - snapshot.power), 40)
    const rising = snapshot.period !== null && snapshot.period > 0 && snapshot.period < 100
    let wanted: "in" | "out" | null = null
    if (snapshot.reactivity < target - 1 && snapshot.power < 99.5 && !rising) wanted = "out"
    else if (snapshot.reactivity > target + 5 || snapshot.power > 100.5) wanted = "in"
    if (wanted === null) {
      if (snapshot.lever !== null) send({ type: "releaseRods" })
    } else if (snapshot.lever !== wanted) send({ type: "moveRods", direction: wanted })
  }
}

describe("edge: a pump lost at power", () => {
  it("is alarmed on low flow, then scrammed on it, and stays short of boiling", () => {
    const seen: Seen = { margin: Infinity }
    const { final } = runScenario({ preset: "critical", seconds: LOST + 900, operate: operator(seen) })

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

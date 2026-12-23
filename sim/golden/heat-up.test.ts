import { describe, expect, it } from "vitest"
import type { Command, CommandResult, Snapshot } from "../../src/engine/index.ts"
import { saturationTemperature } from "../../src/engine/water/index.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"

const HOUR = 3600

// What the operator has seen on the way; reset at the start, as the runner replays the scenario at every speed
type Seen = { reached: number | null; margin: number; valveOpened: boolean }

// A scripted operator: starts the pumps one by one, then takes residual heat removal out and lets pump heat do the rest
function operator(seen: Seen) {
  return (snapshot: Snapshot, send: (command: Command) => CommandResult) => {
    if (snapshot.plantTime === 0) Object.assign(seen, { reached: null, margin: Infinity, valveOpened: false })
    seen.margin = Math.min(seen.margin, saturationTemperature(snapshot.pressure) - snapshot.hotLeg)
    seen.valveOpened ||= snapshot.reliefValvesOpen || snapshot.safetyValvesOpen
    // Hot standby: the steam generator steams and the pressure has arrived
    if (seen.reached === null && snapshot.steamFlow > 0 && snapshot.pressure > 154)
      seen.reached = snapshot.plantTime
    const stopped = snapshot.pumps.indexOf(false)
    if (stopped >= 0) send({ type: "switchPump", pump: stopped, on: true })
    else if (snapshot.residualHeatRemoval) send({ type: "switchResidualHeatRemoval", on: false })
  }
}

describe("golden: heat up from cold shutdown to hot standby", () => {
  it("arrives on pump heat in 14 ± 3 hours without boiling, an alarm or an open valve", () => {
    const seen: Seen = { reached: null, margin: Infinity, valveOpened: false }
    const { final, samples } = runScenario({
      preset: "cold-shutdown",
      seconds: 14.5 * HOUR,
      operate: operator(seen),
    })

    expect(seen.reached).toBeGreaterThan(11 * HOUR)
    expect(seen.reached).toBeLessThan(17 * HOUR)
    expect(seen.margin).toBeGreaterThan(15)
    expect(seen.valveOpened).toBe(false)
    expect(final.alarms).toEqual([])
    expect(final.log.filter((entry) => entry.kind === "alarm" || entry.kind === "scram")).toEqual([])
    expect(final.coolantAverage).toBeCloseTo(291.5, 1)
    expect(final.pressure).toBeCloseTo(155, 0)
    expect(final.steamPressure).toBeCloseTo(76, 0)
    expect(final.steamFlow).toBeCloseTo(7.8, 0)
    expect(final.heat).toMatchObject({ pumps: 14, residualHeatRemoval: 0 })

    const file = new URL("heat-up.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      pressure: { value: (s) => s.pressure, within: 0.5 },
      pressurizerLevel: { value: (s) => s.pressurizerLevel, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.5 },
      steamFlow: { value: (s) => s.steamFlow, within: 0.5 },
      reactivity: { value: (s) => s.reactivity, within: 5 },
    })
    expect(differences).toEqual([])
    // Fourteen plant hours at every speed
  }, 1_800_000)
})

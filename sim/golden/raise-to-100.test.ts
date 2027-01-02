/**
 * From 60 % to 100 % turbine load, as chapter 7 of the procedure does it (ADR 0023): the second feed pump, the bypass on
 * temperature, the reheater, a dilution that makes room for the rods and the load at 3 %/min with the rods on the
 * reference temperature. The runner checks the water and energy balances at every second.
 */
import { describe, expect, it } from "vitest"
import { createEngine } from "../../src/engine/index.ts"
import type { Engine, Snapshot } from "../../src/engine/index.ts"
import { RAISE_AT, runHolding } from "../operators.ts"
import { compareRecorded } from "../recorded.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// K the coolant may be off the reference temperature, the band of ADR 0022
const BAND = 2.8

describe("golden: raise from 60 % to 100 %", () => {
  it("reaches full load without a scram, the coolant on its reference and the bypass shut", () => {
    const seen: Snapshot[] = []
    const engines: Engine[] = []
    const kept = () => {
      const engine = createEngine()
      engines.push(engine)
      return engine
    }
    const { final, samples } = runScenario(SCENARIOS["raise-to-100"], kept, (s, second) => {
      seen[second] = s
    })
    const start = seen[RAISE_AT] as Snapshot
    const full = seen.findIndex((s) => s.turbineLoad >= 99)

    expect(start.turbineLoad).toBeCloseTo(60, 1)
    expect(start).toMatchObject({ bypassSignal: "temperature", reheaterSteam: true, feedPumps: [true, true] })
    // 3 %/min from 60 %
    expect((full - RAISE_AT) / 60).toBeGreaterThan(12)
    expect((full - RAISE_AT) / 60).toBeLessThan(16)
    for (const s of seen.slice(RAISE_AT)) {
      expect(s.bypassOpening).toBe(0)
      expect(Math.abs(s.coolantAverage - s.referenceTemperature)).toBeLessThan(BAND)
      expect(s.steamReliefValveOpening).toBe(0)
    }

    expect(final.scram).toBeNull()
    expect(final.turbineLoad).toBeGreaterThan(99)
    expect(Math.abs(final.electricalOutput - 1210)).toBeLessThan(10)
    expect(Math.abs(final.power - 101)).toBeLessThan(1)
    expect(Math.abs(final.steamPressure - 70)).toBeLessThan(1)
    expect(final.deltaT).toBeLessThan(34.8)
    // The wet exhaust of the load on the way up, which ends once the reheater is on
    expect(final.log.filter((entry) => entry.kind !== "action").map((entry) => entry.text)).toEqual([
      "Alarm: Exhaust moisture high",
    ])

    const file = new URL("raise-to-100.json", import.meta.url)
    const differences = compareRecorded(file, samples, {
      turbineLoad: { value: (s) => s.turbineLoad, within: 0.5 },
      electricalOutput: { value: (s) => s.electricalOutput, within: 5 },
      bypassOpening: { value: (s) => s.bypassOpening, within: 0.5 },
      power: { value: (s) => s.power, within: 1 },
      coolantAverage: { value: (s) => s.coolantAverage, within: 0.5 },
      steamPressure: { value: (s) => s.steamPressure, within: 0.5 },
      primaryPressure: { value: (s) => s.pressure, within: 1 },
      bankD: { value: (s) => s.rods.D[0] as number, within: 2 },
      boron: { value: (s) => s.boron, within: 2 },
    })
    expect(differences).toEqual([])

    // The water from the steam generators is in the hotwell, and the tank has room to take it back (#217)
    expect(final.hotwellLevel).toBeCloseTo(56, 0)
    const engine = engines[0] as Engine
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "open" })
    let after = final
    while (after.hotwellLevel > 50 && after.plantTime < final.plantTime + 600) after = runHolding(engine, 1)
    expect(after.hotwellLevel).toBeLessThanOrEqual(50)
    expect(after.tankContent).toBeGreaterThan(final.tankContent + 30)
  }, 120_000)
})

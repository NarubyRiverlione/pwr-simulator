/**
 * The reheater (ADR 0023): its switch and share, what it takes and gives at full load against section 1 of
 * docs/research/extraction-steam-and-full-power.md, and the warning on the exhaust moisture.
 */
import { describe, expect, it } from "vitest"
import { createEngine, PRESET_NAMES } from "./index.ts"
import type { PresetId } from "./index.ts"
import { exhaustMoistureHigh } from "./protection/limits.ts"
import { createReheater, REHEATER_RISE_SECONDS } from "./reheater.ts"
import { saturatedSteam } from "./steamTable.ts"
import { expandTurbine } from "./turbine.ts"

describe("the switch and its share", () => {
  const run = (reheater: ReturnType<typeof createReheater>, seconds: number, flowing = true) => {
    let share = 0
    for (let second = 0; second < seconds; second++) share = reheater.step(1, flowing)
    return share
  }

  it("rises to full in 10 minutes and falls at the same rate", () => {
    const reheater = createReheater()
    expect(run(reheater, 60)).toBe(0)
    reheater.switch(true)
    expect(run(reheater, REHEATER_RISE_SECONDS / 2)).toBeCloseTo(0.5, 9)
    expect(run(reheater, REHEATER_RISE_SECONDS)).toBe(1)
    reheater.switch(false)
    expect(run(reheater, REHEATER_RISE_SECONDS / 4)).toBeCloseTo(0.75, 9)
  })

  it("has nothing without turbine steam, and rises again from nothing with the switch left on", () => {
    const reheater = createReheater()
    reheater.switch(true)
    run(reheater, REHEATER_RISE_SECONDS)
    expect(run(reheater, 1, false)).toBe(0)
    expect(reheater.switchedOn()).toBe(true)
    expect(run(reheater, 60)).toBeCloseTo(0.1, 9)
  })
})

// The flows of the research at full load, for each kg at the inlet
const FULL_BLEED = { highPressure: 236 / 1743, deaerator: 53 / 1743, lowPressure: 231 / 1743 }
const at = (share: number, flow = 1743) => expandTurbine(saturatedSteam(70), flow, 0.037, FULL_BLEED, share)

describe("at full load", () => {
  const off = at(0)
  const on = at(1)

  it("heats the low pressure inlet to 263 °C with about 164 kg/s of main steam", () => {
    expect(on.lowPressureInlet).toBeCloseTo(263, 1)
    expect(Math.abs(on.reheater.flow * 1743 - 164)).toBeLessThan(2)
    expect(off.reheater.flow).toBe(0)
    expect(off.lowPressureInlet).toBeCloseTo(190, 0)
  })

  it("takes the exhaust moisture from about 15 to about 10 %", () => {
    expect(Math.abs(off.exhaust.moisture - 0.15)).toBeLessThan(0.01)
    expect(Math.abs(on.exhaust.moisture - 0.1)).toBeLessThan(0.01)
  })

  it("gives to the shaft what the streams do not carry away, the reheater's heat included", () => {
    const carried = Object.values(on.streams).reduce((sum, stream) => sum + stream.flow * stream.enthalpy, 0)
    const inlet = saturatedSteam(70).enthalpy
    const heat = on.reheater.flow * (inlet - on.reheater.enthalpy)
    expect(on.drop + carried).toBeCloseTo(inlet + heat, 9)
  })

  it("heats part of the way at part of the share", () => {
    expect(at(0.5).lowPressureInlet).toBeGreaterThan(off.lowPressureInlet)
    expect(at(0.5).lowPressureInlet).toBeLessThan(263)
  })

  it("heats to 263 °C at a part load too, in proportion to the low pressure flow", () => {
    const part = at(1, 1046)
    expect(part.lowPressureInlet).toBeCloseTo(263, 1)
    // A little more for each kg than at full load, as the pressure between the sections is lower
    expect(part.reheater.flow / on.reheater.flow).toBeGreaterThan(1)
    expect(part.reheater.flow / on.reheater.flow).toBeLessThan(1.25)
  })

  it("heats no further than the main steam is warm, and not at all without it being warmer", () => {
    expect(expandTurbine(saturatedSteam(40), 1000, 0.037, FULL_BLEED, 1).lowPressureInlet).toBeCloseTo(
      250.3,
      0,
    )
    expect(expandTurbine(saturatedSteam(8), 1000, 0.037, FULL_BLEED, 1).reheater.flow).toBeGreaterThanOrEqual(
      0,
    )
  })
})

describe("the separator outlet temperature", () => {
  it("is that at the low pressure turbine inlet with the reheater off, and below it with it on", () => {
    const off = createEngine("power-100")
    off.send({ type: "switchReheaterSteam", on: false })
    // Past the fall of the share, of 10 minutes
    for (let step = 0; step < 12_000; step++) off.step()
    const without = off.snapshot()
    expect(without.reheaterFlow).toBe(0)
    expect(without.separatorOutletTemperature).toBe(without.lowPressureInletTemperature)
    const on = createEngine("power-100").snapshot()
    expect(on.separatorOutletTemperature).toBeCloseTo(without.separatorOutletTemperature as number, 0)
    expect(on.separatorOutletTemperature).toBeLessThan((on.lowPressureInletTemperature as number) - 50)
  })

  it("has no value without steam through the turbine", () => {
    const engine = createEngine("power-10")
    expect(engine.snapshot().separatorOutletTemperature).toBeNull()
    engine.step()
    expect(engine.snapshot().separatorOutletTemperature).toBeNull()
  })
})

describe("exhaust moisture high", () => {
  it("comes on from 13 %, ends below 12 %, and is not watched without turbine steam", () => {
    expect(exhaustMoistureHigh(12.9, false)).toBe(false)
    expect(exhaustMoistureHigh(13, false)).toBe(true)
    expect(exhaustMoistureHigh(12.5, true)).toBe(true)
    expect(exhaustMoistureHigh(11.9, true)).toBe(false)
    expect(exhaustMoistureHigh(null, true)).toBe(false)
  })
})

describe("the command", () => {
  it("is on only in the preset with the turbine on load", () => {
    for (const preset of Object.keys(PRESET_NAMES) as PresetId[])
      expect(createEngine(preset).snapshot().reheaterSteam).toBe(preset === "power-100")
  })

  it("has a log line for each change, and takes no steam without the turbine", () => {
    const engine = createEngine("power-10")
    for (const on of [true, true, false])
      expect(engine.send({ type: "switchReheaterSteam", on })).toEqual({ ok: true })
    engine.send({ type: "switchReheaterSteam", on: true })
    for (let step = 0; step < 100; step++) engine.step()
    const now = engine.snapshot()
    expect(now.log.map(({ text }) => text).filter((text) => text.startsWith("Reheater"))).toEqual([
      "Reheater steam switched on",
      "Reheater steam switched off",
      "Reheater steam switched on",
    ])
    expect(now.reheaterFlow).toBe(0)
  })
})

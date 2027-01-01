import { describe, expect, it } from "vitest"
import { createEngine } from "../engine.ts"
import { createProtection } from "./protection.ts"
import type { Readings } from "./scrams.ts"

const calm: Readings = {
  countRate: 100,
  period: null,
  power: 0.00001,
  coolantAverage: 292,
  pressure: 155,
  flow: 100,
  deltaT: 20,
  marginToBoiling: 50,
  pressurizerValveOpen: false,
  steamReliefValveOpen: false,
  steamSafetyValveOpen: false,
  steamGeneratorLevel: 40,
  deaeratorLevel: 50,
  steamFlow: 400,
  mainFeedwaterFlow: 400,
  feedPumpsTripped: null,
  hotwellLevel: 50,
  tankContent: 1700,
  steamGeneratorHeat: 20,
  turbineHeat: 0,
  bypassLimit: 40,
  bypassMode: "automatic",
  bypassSignal: "pressure",
  bypassOpening: 50,
  bypassMaxOpening: 100,
  steamPressure: 76.3,
  bypassSetpoint: 76.3,
  coldShutdownMargin: 5000,
  rodsIn: false,
  residualHeatRemoval: false,
  allPumpsRunning: true,
  condenserPressure: 20,
  bypassWarmEnough: true,
  lubeOilPressure: 1.1,
  rotorSpeed: 0,
  turningGearTripped: false,
  glandSealLost: false,
  exhaustMoisture: null,
  turbineTrip: null,
  breakerClosed: false,
  referenceTemperature: 291.7,
}

// No rod movement reaches a 15 s period past the block at 30 s, so the protections are read directly
describe("short period scram", () => {
  it.each([
    [14.9, "short period"],
    [15, null],
    [-5, null],
    [null, null],
  ])("at a period of %s s", (period, cause) => {
    const protection = createProtection([], () => undefined)
    protection.update({ ...calm, period }, false)
    expect(protection.snapshot(calm).scram).toBe(cause)
  })
})

describe("steam generator level low scram", () => {
  const low = { ...calm, steamGeneratorLevel: 11.4 }

  it("is always watched, below 11.5 %", () => {
    const at = (steamGeneratorLevel: number) => {
      const protection = createProtection([], () => undefined)
      protection.update({ ...calm, power: 0, steamGeneratorLevel }, false)
      return protection.snapshot(calm).scram
    }
    expect(at(11.5)).toBeNull()
    expect(at(11.4)).toBe("steam generator level low")
  })

  it("refuses the reset until the level is back, naming itself", () => {
    const protection = createProtection([], () => undefined)
    protection.update(low, false)
    expect(protection.reset(true, low)).toEqual({
      ok: false,
      reason: "Scram reset refused: steam generator level low",
    })
    expect(protection.reset(true, { ...calm, steamGeneratorLevel: 11.5 })).toEqual({ ok: true })
  })
})

describe("feedwater below steam flow scram", () => {
  const seen = (steamFlow: number, mainFeedwaterFlow: number, steamGeneratorLevel: number) => {
    const protection = createProtection([], () => undefined)
    protection.update({ ...calm, power: 0, steamFlow, mainFeedwaterFlow, steamGeneratorLevel }, false)
    return protection.snapshot(calm).scram
  }
  const both = { ...calm, steamFlow: 1000, mainFeedwaterFlow: 200, steamGeneratorLevel: 25 }

  it("does not come on the difference in flow alone", () => {
    expect(seen(1900, 0, 25.5)).toBeNull()
    expect(seen(1900, 0, 40)).toBeNull()
  })

  it("does not come on the level alone", () => {
    expect(seen(400, 400, 12)).toBeNull()
    expect(seen(956, 200, 12)).toBeNull()
  })

  it("comes on both together, always watched, above 756 kg/s and below 25.5 %", () => {
    expect(seen(956.1, 200, 25.4)).toBe("feedwater below steam flow")
  })

  it("refuses the reset while both stand, naming itself", () => {
    const protection = createProtection([], () => undefined)
    protection.update(both, false)
    expect(protection.reset(true, both)).toEqual({
      ok: false,
      reason: "Scram reset refused: feedwater below steam flow",
    })
    expect(protection.reset(true, { ...both, mainFeedwaterFlow: 300 })).toEqual({ ok: true })
  })

  it("is the first cause in the engine when both feed pumps are lost at full power, and is logged", () => {
    const engine = createEngine()
    engine.send({ type: "loadPreset", preset: "power-100" })
    for (const pump of [0, 1]) engine.send({ type: "switchFeedPump", pump, on: false })
    for (let i = 0; i < 600 && engine.snapshot().scram === null; i++) engine.step()
    const { scram, steamGeneratorLevel, log } = engine.snapshot()
    expect(scram).toBe("feedwater below steam flow")
    expect(steamGeneratorLevel).toBeGreaterThan(11.5)
    expect(log.map(({ text }) => text)).toContain("SCRAM: feedwater below steam flow")
  })
})

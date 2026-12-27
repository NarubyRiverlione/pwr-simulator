import { describe, expect, it } from "vitest"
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
  hotwellLevel: 50,
  tankContent: 1700,
  steamGeneratorHeat: 20,
  bypassLimit: 40,
  bypassOpening: 50,
  bypassMaxOpening: 100,
  steamPressure: 76.3,
  bypassSetpoint: 76.3,
  rodsIn: false,
  residualHeatRemoval: false,
  allPumpsRunning: true,
  condenserPressure: 20,
  bypassWarmEnough: true,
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

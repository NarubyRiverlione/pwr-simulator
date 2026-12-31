import { describe, expect, it } from "vitest"
import type { AlarmId } from "./alarms.ts"
import { bypassHeatZones } from "./limits.ts"
import { createProtection } from "./protection.ts"
import type { Readings } from "./scrams.ts"

// At power with the bypass at half, the heat at half of what it can take and the pressure at the setpoint
const calm: Readings = {
  countRate: 100,
  period: null,
  power: 20,
  coolantAverage: 300,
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
// The bypass as the engine gives it while shut off
const SHUT: Partial<Readings> = { bypassLimit: 0, bypassOpening: 0, bypassMaxOpening: 0 }

// Steps the protections through changes of the calm readings, and tells which bypass alarms are lit after each
function watch() {
  const protection = createProtection([], () => undefined)
  let readings = calm
  return (changes: Partial<Readings>, id: AlarmId) => {
    readings = { ...readings, ...changes }
    protection.update(readings, false)
    return protection.snapshot(readings).alarms.find((alarm) => alarm.id === id)?.state ?? "off"
  }
}

describe("bypass near its limit", () => {
  const id = "bypass-near-limit"

  it("comes on at 80 % of what the bypass can take and clears at 78 %", () => {
    const step = watch()
    expect(step({ steamGeneratorHeat: 31.9 }, id)).toBe("off")
    expect(step({ steamGeneratorHeat: 32 }, id)).toBe("new")
    // Between the two it keeps the state it had
    expect(step({ steamGeneratorHeat: 31.3 }, id)).toBe("new")
    // 78 % of 40 is 31.2
    expect(step({ steamGeneratorHeat: 31.2 }, id)).toBe("cleared")
    expect(step({ steamGeneratorHeat: 31.9 }, id)).toBe("cleared")
    expect(step({ steamGeneratorHeat: 32 }, id)).toBe("new")
  })

  it("follows the limit of the override, a quarter", () => {
    const step = watch()
    expect(step({ bypassLimit: 10, bypassMaxOpening: 25, steamGeneratorHeat: 7.9 }, id)).toBe("off")
    expect(step({ steamGeneratorHeat: 8 }, id)).toBe("new")
  })

  it("does not come on while shut off, and ends at once when shut off", () => {
    const step = watch()
    expect(step({ ...SHUT, steamGeneratorHeat: 30 }, id)).toBe("off")
    expect(step({ bypassLimit: 40, bypassMaxOpening: 100, steamGeneratorHeat: 33 }, id)).toBe("new")
    expect(step(SHUT, id)).toBe("cleared")
  })

  it("has its yellow zone at 80 % of the limit, and none while shut off", () => {
    expect(bypassHeatZones(40)).toEqual([{ gauge: "bypassHeat", level: "alarm", side: "above", at: 32 }])
    expect(bypassHeatZones(0)).toEqual([])
  })
})

describe("bypass at its limit", () => {
  const id = "bypass-at-limit"
  const above = { steamPressure: 76.4 }

  it.each<[string, Partial<Readings>, string]>([
    ["fully open above the setpoint", { ...above, bypassOpening: 100 }, "new"],
    ["fully open but for rounding", { ...above, bypassOpening: 100 - 1e-12 }, "new"],
    ["not quite open", { ...above, bypassOpening: 99.9 }, "off"],
    ["fully open at the setpoint", { bypassOpening: 100 }, "off"],
    ["opened fully by hand below the setpoint", { bypassOpening: 100, steamPressure: 70 }, "off"],
    ["at its quarter with the override", { ...above, bypassOpening: 25, bypassMaxOpening: 25 }, "off"],
    [
      "beyond its quarter on the way back to it",
      { ...above, bypassOpening: 100, bypassMaxOpening: 25 },
      "off",
    ],
    // The status LCD gives the reason, and the steam relief valve alarm follows
    ["shut off with the pressure above the setpoint", { ...SHUT, steamPressure: 79 }, "off"],
  ])("%s: %j", (_, changes, state) => {
    expect(watch()(changes, id)).toBe(state)
  })

  it("clears below 98 % open", () => {
    const step = watch()
    expect(step({ ...above, bypassOpening: 100 }, id)).toBe("new")
    expect(step({ bypassOpening: 98.1 }, id)).toBe("new")
    expect(step({ bypassOpening: 97.9 }, id)).toBe("cleared")
    expect(step({ bypassOpening: 99.9 }, id)).toBe("cleared")
  })

  it("ends when the override limits the valve to a quarter, and works again with the full range", () => {
    const step = watch()
    expect(step({ ...above, bypassOpening: 100 }, id)).toBe("new")
    expect(step({ bypassMaxOpening: 25 }, id)).toBe("cleared")
    expect(step({ bypassOpening: 25, steamPressure: 79 }, id)).toBe("cleared")
    expect(step({ bypassMaxOpening: 100 }, id)).toBe("cleared")
    expect(step({ bypassOpening: 100 }, id)).toBe("new")
  })

  it("clears when the pressure is back at the setpoint, and when shut off", () => {
    const step = watch()
    expect(step({ ...above, bypassOpening: 100 }, id)).toBe("new")
    expect(step({ steamPressure: 76.3 }, id)).toBe("cleared")
    expect(step(above, id)).toBe("new")
    expect(step(SHUT, id)).toBe("cleared")
  })

  // On the temperature the pressure setpoint says nothing: fully open is all it has
  it.each([
    ["automatic", "temperature", "new"],
    ["manual", "temperature", "off"],
    ["automatic", "pressure", "off"],
  ] as const)("fully open below the setpoint, in %s on %s, is %s", (bypassMode, bypassSignal, state) => {
    const step = watch()
    const open = { bypassOpening: 100, bypassMaxOpening: 100, steamPressure: 70, bypassSetpoint: 76.3 }
    expect(step({ ...open, bypassLimit: 40, bypassMode, bypassSignal }, id)).toBe(state)
  })
})

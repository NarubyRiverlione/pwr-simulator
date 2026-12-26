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
  steamGeneratorHeat: 20,
  bypassLimit: 40,
  bypassOpening: 50,
  bypassMaxOpening: 100,
  steamPressure: 76.3,
  bypassSetpoint: 76.3,
  rodsIn: false,
  residualHeatRemoval: false,
  allPumpsRunning: true,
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
    ["at its quarter with the override", { ...above, bypassOpening: 25, bypassMaxOpening: 25 }, "new"],
    // The status LCD gives the reason, and the steam relief valve alarm follows
    ["shut off with the pressure above the setpoint", { ...SHUT, steamPressure: 79 }, "off"],
  ])("%s: %j", (_, changes, state) => {
    expect(watch()(changes, id)).toBe(state)
  })

  it.each([
    [100, 100],
    [25, 25],
  ])("with %i %% allowed, clears below 98 %% of it", (bypassMaxOpening, most) => {
    const step = watch()
    expect(step({ ...above, bypassMaxOpening, bypassOpening: most }, id)).toBe("new")
    expect(step({ bypassOpening: most * 0.981 }, id)).toBe("new")
    expect(step({ bypassOpening: most * 0.979 }, id)).toBe("cleared")
    expect(step({ bypassOpening: most * 0.999 }, id)).toBe("cleared")
  })

  it("clears when the pressure is back at the setpoint, and when shut off", () => {
    const step = watch()
    expect(step({ ...above, bypassOpening: 100 }, id)).toBe("new")
    expect(step({ steamPressure: 76.3 }, id)).toBe("cleared")
    expect(step(above, id)).toBe("new")
    expect(step(SHUT, id)).toBe("cleared")
  })
})

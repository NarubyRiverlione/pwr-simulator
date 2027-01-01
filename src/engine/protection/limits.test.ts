import { describe, expect, it } from "vitest"
import { createEngine } from "../engine.ts"
import type { AlarmId } from "./alarms.ts"
import {
  LIMITS,
  readingOf,
  condenserPressureHigh,
  CONDENSER_PRESSURE_ZONES,
  CONDENSATE_ZONES,
  hotwellLevelHigh,
  hotwellLevelLow,
  steamGeneratorLevelHigh,
  steamGeneratorLevelLow,
  STEAM_GENERATOR_ZONES,
  storageTankLow,
} from "./limits.ts"
import type { Gauge, Limit } from "./limits.ts"
import { createProtection, shortPeriodBlocks } from "./protection.ts"
import type { Readings, ScramId } from "./scrams.ts"

// At power and working pressure, with nothing past a setpoint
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
const BLOCKED: readonly ScramId[] = ["source-range", "intermediate-range", "power-range-low"]

// What the protections do with these readings, after a first step on the calm ones
function seen(changes: Partial<Readings>, blocked = BLOCKED, before: Partial<Readings> = {}) {
  const protection = createProtection(blocked, () => undefined)
  protection.update({ ...calm, ...before }, false)
  const readings = { ...calm, ...before, ...changes }
  protection.update(readings, false)
  const { scram, alarms, limits } = protection.snapshot(readings)
  return { scram, alarms: alarms.map(({ id }) => id).filter((id) => id !== "scram"), limits }
}

describe("pressure, flow and margin setpoints", () => {
  it.each<[Partial<Readings>, string | null, AlarmId[]]>([
    [{ pressure: 150 }, null, []],
    [{ pressure: 149.9 }, null, ["pressure-low"]],
    [{ pressure: 129.6 }, null, ["pressure-low"]],
    [{ pressure: 129.5 }, "pressurizer pressure low", ["pressure-low"]],
    [{ pressure: 160 }, null, []],
    [{ pressure: 160.1 }, null, ["pressure-high"]],
    [{ pressure: 165.5 }, null, ["pressure-high"]],
    [{ pressure: 165.6 }, "pressurizer pressure high", ["pressure-high"]],
    [{ flow: 95 }, null, []],
    [{ flow: 94.9 }, null, ["flow-low"]],
    [{ flow: 90 }, null, ["flow-low"]],
    [{ flow: 89.9 }, "coolant flow low", ["flow-low"]],
    [{ marginToBoiling: 15 }, null, []],
    [{ marginToBoiling: 14.9 }, null, ["margin-low"]],
    [{ marginToBoiling: 8 }, null, ["margin-low"]],
    [{ marginToBoiling: 7.9 }, "margin to boiling low", ["margin-low"]],
    [{ deltaT: 34.8 }, null, []],
    [{ deltaT: 34.9 }, null, ["delta-t-high"]],
    [{ deltaT: 36.8 }, null, ["delta-t-high"]],
    [{ deltaT: 36.9 }, "overpower delta T", ["delta-t-high"]],
  ])("at %j", (changes, scram, alarms) => {
    expect(seen(changes)).toMatchObject({ scram, alarms })
  })

  it("leaves the low pressure scram and both flow protections alone at 10 % power and below", () => {
    for (const changes of [{ flow: 4 }, { pressure: 100 }])
      expect(seen({ ...changes, power: 10 }, BLOCKED).scram).toBeNull()
    expect(seen({ flow: 4, power: 10 }).alarms).toEqual([])
  })

  it("watches high pressure and margin without power", () => {
    expect(seen({ pressure: 166, power: 0 }).scram).toBe("pressurizer pressure high")
    expect(seen({ marginToBoiling: 5, power: 0 }).scram).toBe("margin to boiling low")
  })

  it("watches delta T at any power, with no startup block", () => {
    for (const blocked of [BLOCKED, []])
      expect(seen({ deltaT: 37, power: 0 }, blocked).scram).toBe("overpower delta T")
  })

  it("has the delta T setpoints at 103 %, 102 % and 109 % of the engine's at full power and full flow", () => {
    const { power, flow, deltaT } = createEngine("power-100").snapshot()
    expect(power).toBeCloseTo(100, 1)
    expect(flow).toBe(100)
    expect(LIMITS.deltaTAlarm.at / deltaT).toBeCloseTo(1.03, 3)
    expect((LIMITS.deltaTAlarm.clearsAt as number) / deltaT).toBeCloseTo(1.02, 3)
    expect(LIMITS.deltaTScram.at / deltaT).toBeCloseTo(1.09, 3)
  })

  it("has no low pressure alarm before working pressure, and keeps it after", () => {
    const cold = { pressure: 26, power: 0 }
    expect(seen({}, BLOCKED, cold).alarms).toEqual([])
    expect(seen({ pressure: 140 }, BLOCKED, cold).alarms).toEqual([])
    // Once there, a later fall is alarmed
    const protection = createProtection([], () => undefined)
    for (const pressure of [26, 155, 100]) protection.update({ ...calm, ...cold, pressure }, false)
    expect(protection.snapshot({ ...calm, ...cold, pressure: 100 }).alarms).toEqual([
      { id: "pressure-low", state: "new" },
    ])
  })
})

describe("clearing points", () => {
  type Value =
    "pressure" | "marginToBoiling" | "flow" | "power" | "countRate" | "deltaT" | "coldShutdownMargin"
  // A value past the setpoint, one just short of the clearing point, and the clearing point
  const CASES: [AlarmId, Value, number, number, number][] = [
    ["pressure-low", "pressure", 149.9, 150.9, 151],
    ["pressure-high", "pressure", 160.1, 159.1, 159],
    ["margin-low", "marginToBoiling", 14.9, 15.9, 16],
    ["flow-low", "flow", 94.9, 95.9, 96],
    ["power-high", "power", 103.1, 102.1, 102],
    ["delta-t-high", "deltaT", 34.9, 34.5, 34.47],
    // The lowest count rate is 100, with all rods in
    ["count-rate-rising", "countRate", 200, 181, 180],
    ["cold-margin-low", "coldShutdownMargin", 999, 1099, 1100],
  ]

  const start = (value: Value) => {
    const protection = createProtection(BLOCKED, () => undefined)
    let readings: Readings = { ...calm, rodsIn: value === "countRate" }
    const step = (changes: Partial<Readings> = {}) => {
      readings = { ...readings, ...changes }
      const came = protection.update(readings, false)
      return { came, lit: protection.snapshot(readings).alarms.map(({ id, state }) => `${id} ${state}`) }
    }
    step()
    return { protection, step }
  }

  it.each(CASES)("%s holds between its setpoint and clearing point", (id, value, on, between, clears) => {
    const { step } = start(value)
    expect(step({ [value]: on }).lit).toEqual([`${id} new`])
    expect(step({ [value]: between })).toEqual({ came: false, lit: [`${id} new`] })
    expect(step({ [value]: clears }).lit).toEqual([`${id} cleared`])
    // Off again, the same value between the two does not bring it on
    expect(step({ [value]: between })).toEqual({ came: false, lit: [`${id} cleared`] })
    expect(step({ [value]: on })).toEqual({ came: true, lit: [`${id} new`] })
  })

  it.each(CASES)("%s acknowledged does not come back between the two", (id, value, on, between, clears) => {
    const { protection, step } = start(value)
    step({ [value]: on })
    protection.acknowledge()
    for (const next of [between, on, between])
      expect(step({ [value]: next })).toEqual({ came: false, lit: [`${id} acknowledged`] })
    expect(step({ [value]: clears }).lit).toEqual([])
  })

  it.each<[Value, number, number, Partial<Readings>]>([
    ["flow", 94.9, 95.5, { power: 10 }],
    ["countRate", 200, 190, { rodsIn: false }],
  ])("ends the %s alarm at once when it is no longer watched", (value, on, between, unwatched) => {
    const { protection, step } = start(value)
    step({ [value]: on })
    protection.acknowledge()
    step({ [value]: between })
    expect(step(unwatched).lit).toEqual([])
  })
})

describe("period setpoints", () => {
  it.each<[number | null, boolean, string | null]>([
    [null, false, null],
    [-10, false, null],
    [0, false, null],
    [30, false, null],
    [29.9, true, null],
    [15, true, null],
    [14.9, true, "short period"],
  ])("at %s s", (period, short, scram) => {
    expect(shortPeriodBlocks(period)).toBe(short)
    expect(seen({ period })).toMatchObject({ scram, alarms: short ? ["short-period"] : [] })
  })
})

describe("setpoints that trip on the value itself", () => {
  const except = (id: ScramId) => BLOCKED.filter((other) => other !== id)

  it.each<[Partial<Readings>, readonly ScramId[], string]>([
    [{ countRate: 1e5 }, except("source-range"), "source range high"],
    [{ power: 25 }, except("intermediate-range"), "intermediate range high"],
    [{ power: 25 }, except("power-range-low"), "power range high, low setting"],
    [{ power: 109 }, BLOCKED, "power range high"],
  ])("trips at %j", (changes, blocked, scram) => {
    expect(seen(changes, blocked).scram).toBe(scram)
  })
})

describe("startup scram near", () => {
  const WARNING: AlarmId = "startup-scram-near"
  const except = (id: ScramId) => BLOCKED.filter((other) => other !== id)

  // Below the warning point, on it, between it and the clearing point, and the clearing point
  const CASES: [ScramId, "countRate" | "power", number, number, number, number][] = [
    ["source-range", "countRate", 49_999, 5e4, 45_001, 4.5e4],
    ["intermediate-range", "power", 19.99, 20, 19.01, 19],
    ["power-range-low", "power", 19.99, 20, 19.01, 19],
  ]

  // Only this startup scram is watched unless other blocks are given
  const start = (blocked: readonly ScramId[]) => {
    const protection = createProtection(blocked, () => undefined)
    let readings: Readings = { ...calm, power: 15 }
    const step = (changes: Partial<Readings> = {}) => {
      readings = { ...readings, ...changes }
      const came = protection.update(readings, false)
      return { came, lit: protection.snapshot(readings).alarms.map(({ id, state }) => `${id} ${state}`) }
    }
    const block = (id: ScramId) => {
      protection.block(id, true, readings)
      return step()
    }
    step()
    return { protection, step, block }
  }

  it.each(CASES)(
    "%s warns on its point and holds to its clearing point",
    (id, value, below, on, between, clears) => {
      const { step } = start(except(id))
      expect(step({ [value]: below })).toEqual({ came: false, lit: [] })
      expect(step({ [value]: on })).toEqual({ came: true, lit: [`${WARNING} new`] })
      expect(step({ [value]: between })).toEqual({ came: false, lit: [`${WARNING} new`] })
      expect(step({ [value]: clears }).lit).toEqual([`${WARNING} cleared`])
      expect(step({ [value]: between })).toEqual({ came: false, lit: [`${WARNING} cleared`] })
    },
  )

  it.each(CASES)("%s warning ends when that scram is blocked", (id, value, _, on) => {
    const { protection, step, block } = start(except(id))
    step({ [value]: on })
    protection.acknowledge()
    expect(block(id).lit).toEqual([])
  })

  it.each(CASES)("%s warning stays when only another scram is blocked", (id, value, _, on) => {
    const other: ScramId = id === "source-range" ? "intermediate-range" : "source-range"
    const { step, block } = start(except(id).filter((blocked) => blocked !== other))
    step({ [value]: on })
    expect(block(other).lit).toEqual([`${WARNING} new`])
  })

  it("is one alarm when two are past their point, until both are blocked", () => {
    const { protection, step, block } = start(["source-range"])
    expect(step({ power: 20 })).toEqual({ came: true, lit: [`${WARNING} new`] })
    protection.acknowledge()
    expect(block("intermediate-range").lit).toEqual([`${WARNING} acknowledged`])
    expect(block("power-range-low").lit).toEqual([])
  })

  it("does not count one that is between its clearing and warning points as on, after another one", () => {
    const { step } = start([])
    step({ countRate: 5e4 })
    expect(step({ power: 19.5 }).lit).toEqual([`${WARNING} new`])
    // Only the source range was on: the two on power stay off
    expect(step({ countRate: 4.5e4 }).lit).toEqual([`${WARNING} cleared`])
  })

  it("has a zone on each gauge at the value it warns from, until that scram is blocked", () => {
    const points = (blocked: readonly ScramId[]) =>
      seen({}, blocked, { power: 15 })
        .limits.filter(({ gauge, level, at }) => level === "alarm" && (gauge === "power" ? at < 100 : true))
        .filter(({ gauge }) => gauge === "countRate" || gauge === "intermediateRange" || gauge === "power")
        .map(({ gauge, side, at }) => `${gauge} ${side} ${at}`)
    expect(points([])).toEqual(["countRate above 50000", "intermediateRange above 20", "power above 20"])
    expect(points(BLOCKED)).toEqual([])
    expect(points(["intermediate-range"])).toEqual(["countRate above 50000", "power above 20"])
  })
})

// The alarm or scram each gauge limit stands for
const WARNS: Readonly<
  Record<Gauge, Partial<Record<Limit["level"], (result: ReturnType<typeof seen>) => boolean>>>
> = {
  power: {
    alarm: ({ alarms }) => alarms.includes("power-high") || alarms.includes("startup-scram-near"),
    scram: ({ scram }) => scram !== null,
  },
  intermediateRange: {
    alarm: ({ alarms }) => alarms.includes("startup-scram-near"),
    scram: ({ scram }) => scram === "intermediate range high",
  },
  countRate: {
    alarm: ({ alarms }) => alarms.includes("startup-scram-near"),
    scram: ({ scram }) => scram === "source range high",
  },
  coolantAverage: {},
  pressure: {
    alarm: ({ alarms }) => alarms.some((id) => id.startsWith("pressure")),
    scram: ({ scram }) => scram?.startsWith("pressurizer") === true,
  },
  flow: { alarm: ({ alarms }) => alarms.includes("flow-low"), scram: ({ scram }) => scram !== null },
  marginToBoiling: {
    alarm: ({ alarms }) => alarms.includes("margin-low"),
    scram: ({ scram }) => scram !== null,
  },
  deltaT: {
    alarm: ({ alarms }) => alarms.includes("delta-t-high"),
    scram: ({ scram }) => scram === "overpower delta T",
  },
  steamGeneratorLevel: { scram: ({ scram }) => scram === "steam generator level low" },
  period: {
    alarm: ({ alarms }) => alarms.includes("short-period"),
    scram: ({ scram }) => scram === "short period",
  },
}

describe("gauge bands and setpoints", () => {
  // Nothing blocked, so that every limit is watched; the other readings stay calm
  const { limits } = seen({}, [], { power: 10.1 })

  it("covers every gauge with a setpoint", () => {
    expect(new Set(limits.map(({ gauge }) => gauge))).toEqual(new Set(Object.keys(WARNS)))
  })

  it.each(limits)("$gauge $level $side $at warns past the band edge and not before it", (limit) => {
    const { gauge, level, side, at } = limit
    // A block zone warns of nothing, tried below
    if (level === "block") return
    const warns = WARNS[gauge][level]
    // The coolant cold alarm comes on a withdrawal, which is tried in protection.test.ts
    if (warns === undefined) return
    const step = (side === "above" ? 1 : -1) * at * 1e-6
    const past = (value: number) => warns(seen({ [readingOf(gauge)]: value }, [], { power: 10.1 }))
    expect(past(at + step)).toBe(true)
    // A limit further on may share the alarm check, never one before it
    expect(past(at - step)).toBe(limits.some((other) => sameAndNearer(limit, other)))
  })

  it("drops the band of a scram that is blocked or not watched", () => {
    const at = (changes: Partial<Readings>, blocked: readonly ScramId[]) =>
      seen(changes, blocked).limits.map((limit) => `${limit.gauge} ${limit.level} ${limit.at}`)
    expect(at({}, BLOCKED)).not.toContain("power scram 25")
    expect(at({}, [])).toContain("countRate scram 100000")
    expect(at({ power: 5 }, BLOCKED)).not.toContain("flow scram 90")
  })
})

describe("block zones", () => {
  const zones = (limits: readonly Limit[]) =>
    limits.filter(({ level }) => level === "block").map(({ gauge, at }) => `${gauge} ${at}`)
  const all = ["countRate 10000", "intermediateRange 10", "power 10"]

  it("start at the block point of each startup scram, the source range in counts/s", () => {
    expect(zones(seen({}, []).limits)).toEqual(all)
  })

  it("go with the block of their scram, and come back when it is removed or drops out", () => {
    const protection = createProtection([], () => undefined)
    const now = (power = 20) => {
      const readings = { ...calm, power }
      protection.update(readings, false)
      return zones(protection.snapshot(readings).limits)
    }
    expect(now()).toEqual(all)
    protection.block("intermediate-range", true, calm)
    expect(now()).toEqual(["countRate 10000", "power 10"])
    protection.block("intermediate-range", false, calm)
    expect(now()).toEqual(all)
    protection.block("power-range-low", true, calm)
    expect(now()).toEqual(["countRate 10000", "intermediateRange 10"])
    // Power falls below the block point
    expect(now(5)).toEqual(all)
  })

  it("trip nothing and bring no alarm", () => {
    const result = seen({ countRate: 4e4, power: 19 }, [], { power: 19 })
    expect(result).toMatchObject({ scram: null, alarms: [] })
  })
})

function sameAndNearer(limit: Limit, other: Limit) {
  const nearer = limit.side === "above" ? other.at < limit.at : other.at > limit.at
  return nearer && other.gauge === limit.gauge && other.level === limit.level && other.side === limit.side
}

describe("condenser pressure", () => {
  it("is high above 135 mbar and clears at 125 mbar, only while watched", () => {
    expect(condenserPressureHigh(135, true, false)).toBe(false)
    expect(condenserPressureHigh(135.1, true, false)).toBe(true)
    expect(condenserPressureHigh(125.1, true, true)).toBe(true)
    expect(condenserPressureHigh(125, true, true)).toBe(false)
    expect(condenserPressureHigh(1000, false, true)).toBe(false)
  })

  it("has a yellow zone from 135 mbar and a red one from 169 mbar", () => {
    expect(CONDENSER_PRESSURE_ZONES.map(({ level, at }) => [level, at])).toEqual([
      ["alarm", 135],
      ["scram", 169],
    ])
  })
})

describe("hotwell and storage tank", () => {
  it.each([
    // Setpoint, just past it, just short of the clearing point, the clearing point
    ["hotwell level low below 30 %, clearing at 32 %", hotwellLevelLow, 30, 29.9, 31.9, 32],
    ["hotwell level high above 70 %, clearing at 68 %", hotwellLevelHigh, 70, 70.1, 68.1, 68],
    ["storage tank low below 53 % of 1700 m³, clearing at 55 %", storageTankLow, 901, 900.9, 934.9, 935],
  ])("%s", (_, warns, at, past, held, clears) => {
    expect(warns(at, false)).toBe(false)
    expect(warns(past, false)).toBe(true)
    expect(warns(held, false)).toBe(false)
    expect(warns(held, true)).toBe(true)
    expect(warns(clears, true)).toBe(false)
  })

  it("have yellow zones on their gauges, and a red one for the trip on deaerator level", () => {
    expect(CONDENSATE_ZONES.map(({ gauge, level, side, at }) => [gauge, level, side, at])).toEqual([
      ["hotwellLevel", "alarm", "below", 30],
      ["hotwellLevel", "alarm", "above", 70],
      ["storageTank", "alarm", "below", 901],
      ["deaeratorLevel", "alarm", "below", 30],
      ["deaeratorLevel", "alarm", "above", 70],
      ["deaeratorLevel", "scram", "below", 10],
    ])
  })
})

describe("steam generator level", () => {
  it.each([
    ["low below 25 %, clearing at 27 %", steamGeneratorLevelLow, 25, 24.9, 26.9, 27],
    ["high above 60 %, clearing at 58 %", steamGeneratorLevelHigh, 60, 60.1, 58.1, 58],
  ])("warns of a level %s", (_, warns, at, past, held, cleared) => {
    expect(warns(at, false)).toBe(false)
    expect(warns(past, false)).toBe(true)
    expect(warns(held, false)).toBe(false)
    expect(warns(held, true)).toBe(true)
    expect(warns(cleared, true)).toBe(false)
  })

  it("gives the yellow and red zones of its gauge", () => {
    expect(STEAM_GENERATOR_ZONES.map(({ level, side, at }) => [level, side, at])).toEqual([
      ["alarm", "below", 25],
      ["alarm", "above", 60],
      ["scram", "below", 11.5],
      ["scram", "above", 69],
    ])
  })
})

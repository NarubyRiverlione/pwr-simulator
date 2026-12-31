import { describe, expect, it } from "vitest"
import { LIMITS, readingOf } from "../src/engine/protection/limits.ts"
import { createEngine } from "../src/engine/index.ts"
import type { Snapshot } from "../src/engine/index.ts"
import { toCsv } from "./csv.ts"
import { createRecorder, PANELS, SETPOINTS, thin } from "./report-data.ts"
import type { Sample } from "./report-data.ts"

const column = (key: string) => PANELS.flatMap((panel) => panel.series).findIndex((s) => s.key === key)
const setpoint = (level: string, gauge: string, at: number) =>
  SETPOINTS.findIndex((s) => s.level === level && s.gauge === gauge && s.at === at)

function record(snapshots: readonly Snapshot[]) {
  const recorder = createRecorder()
  snapshots.forEach(recorder.observe)
  return recorder.recording()
}

describe("report data", () => {
  it("graphs everything the ticket names", () => {
    const keys = PANELS.flatMap((panel) => panel.series.map((s) => s.key))
    for (const key of ["power", "countRate", "reactivity", "period", "coolantAverage", "hotLeg", "coldLeg"])
      expect(keys).toContain(key)
    for (const key of ["fuel", "pressure", "pressureSetpoint", "pressurizerLevel", "flow", "marginToBoiling"])
      expect(keys).toContain(key)
    for (const key of ["rodsA", "rodsD", "rodsSA", "rodsSE", "steamPressure", "steamFlow"])
      expect(keys).toContain(key)
  })

  it("takes every setpoint from the engine's table", () => {
    for (const limit of Object.values(LIMITS))
      expect(SETPOINTS).toContainEqual({
        gauge: readingOf(limit.gauge),
        level: limit.level,
        side: limit.side,
        at: limit.at,
      })
  })

  it("draws the intermediate range on the power graph, and no block point anywhere", () => {
    expect(SETPOINTS.filter((s) => s.gauge === "power").map((s) => s.at)).toEqual([25, 109, 103, 20])
    expect(SETPOINTS.filter((s) => s.gauge === "countRate").map((s) => s.at)).toEqual([1e5, 5e4])
    // Still watched with only the low setting blocked
    const engine = createEngine("hot-standby")
    const low = setpoint("scram", "power", LIMITS.intermediateRange.at)
    const snapshot = engine.snapshot()
    const limits = snapshot.limits.filter((limit) => limit.gauge !== "power")
    expect(record([{ ...snapshot, limits }]).samples[0]?.watched[low]).toBe(true)
  })

  it("has a setpoint watched only when the engine watches it", () => {
    const low = setpoint("alarm", "pressure", LIMITS.pressureLowAlarm.at)
    const [cold] = record([createEngine("cold-shutdown").snapshot()]).samples
    const [hot] = record([createEngine("hot-standby").snapshot()]).samples
    expect(cold?.watched[low]).toBe(false)
    expect(hot?.watched[low]).toBe(true)
  })

  it("marks alarms and scrams at their time in the run, over a newly loaded preset too", () => {
    const engine = createEngine("critical")
    const snapshots = [engine.snapshot()]
    const second = () => {
      for (let step = 0; step < 10; step++) engine.step()
      snapshots.push(engine.snapshot())
    }
    second()
    second()
    engine.send({ type: "loadPreset", preset: "critical" })
    second()
    engine.send({ type: "scram" })
    second()
    second()
    const { markers, samples } = record(snapshots)
    expect(markers).toContainEqual({ time: 3, kind: "preset", text: "Loaded preset critical" })
    expect(markers.filter((m) => m.kind === "scram")).toEqual([
      { time: 3, kind: "scram", text: "SCRAM: manual" },
    ])
    expect(samples.map((s) => s.time)).toEqual([0, 1, 2, 3, 4, 5])
  })

  it("marks an alarm with what it says", () => {
    const engine = createEngine("cold-shutdown")
    engine.send({ type: "selectRods", selection: "SA" })
    engine.send({ type: "moveRods", direction: "out" })
    expect(record([engine.snapshot()]).markers).toEqual([
      { time: 0, kind: "alarm", text: "Alarm: Coolant cold, withdrawal blocked" },
    ])
  })
})

// A run that holds still but for one column
function steady(length: number, value: (second: number) => number, key = "pressure"): Sample[] {
  const base = record([createEngine("hot-standby").snapshot()]).samples[0] as Sample
  const at = column(key)
  return Array.from({ length }, (_, time) => ({
    ...base,
    time,
    plantTime: time,
    values: base.values.map((v, i) => (i === at ? value(time) : v)),
  }))
}

describe("thinning", () => {
  it("keeps every second of a fast change in a long run, and few of a quiet one", () => {
    const day = 24 * 3600
    const kept = thin(steady(day, (t) => (t < 40_000 ? 155 : t < 40_005 ? 155 - 5 * (t - 40_000) : 130)))
    const times = kept.map((s) => s.time)
    expect(times).toEqual(expect.arrayContaining([40_000, 40_001, 40_002, 40_003, 40_004, 40_005]))
    expect(kept.length).toBeLessThan(1100)
    expect(times[0]).toBe(0)
    expect(times.at(-1)).toBe(day - 1)
  })

  it("keeps the start and end of a gap, and judges a log graph by decades", () => {
    const gap = thin(steady(5000, (t) => (t >= 100 && t < 200 ? Number.NaN : 100), "period")).map(
      (s) => s.time,
    )
    expect(gap).toEqual(expect.arrayContaining([99, 100, 199, 200]))
    // A tenfold step far below full power still counts
    const low = thin(steady(5000, (t) => (t < 100 ? 1e-6 : t < 200 ? 1e-5 : 100), "power")).map((s) => s.time)
    expect(low).toEqual(expect.arrayContaining([99, 100]))
  })

  it("sees what a log graph does not draw as a gap", () => {
    const period = (t: number) => (t < 100 ? 500 : t < 200 ? 5000 : t < 300 ? 500 : t < 400 ? -500 : 500)
    const times = thin(steady(5000, period, "period")).map((s) => s.time)
    expect(times).toEqual(expect.arrayContaining([99, 100, 199, 200, 299, 300, 399, 400]))
    // Changes past the end of the graph are not worth a point
    const beyond = thin(steady(5000, (t) => (t < 102 ? 2000 : 9000), "period")).map((s) => s.time)
    expect(beyond).not.toContain(101)
  })

  it("keeps the second a setpoint starts to be watched", () => {
    const samples = steady(5000, () => 155).map((s) => ({
      ...s,
      watched: s.watched.map(() => s.time >= 1234),
    }))
    expect(thin(samples).map((s) => s.time)).toContain(1234)
  })

  it("keeps nothing of nothing", () => {
    expect(thin([])).toEqual([])
  })
})

describe("CSV", () => {
  it("has a column per graphed value, and an empty cell where there is none", () => {
    const [header, row] = toCsv(record([createEngine("hot-standby").snapshot()]).samples).split("\n")
    const names = header?.split(",") as string[]
    const cells = row?.split(",") as string[]
    expect(names.slice(0, 3)).toEqual(["time", "plantTime", "power"])
    expect(cells).toHaveLength(names.length)
    expect(cells[names.indexOf("pressure")]).toBe("155")
    expect(cells[names.indexOf("period")]).toBe("")
  })
})

/**
 * What a report shows of a run: the values of each graph over run time, the setpoints while the engine watches them,
 * and the alarms and scrams. A value is kept per plant second and thinned out where nothing happens.
 */
import { LIMITS, readingOf } from "../src/engine/protection/limits.ts"
import type { Gauge, Limit } from "../src/engine/protection/limits.ts"
import type { LogEntry, Snapshot } from "../src/engine/index.ts"

export type Series = {
  // Column name in the CSV
  readonly key: string
  readonly label: string
  readonly value: (snapshot: Snapshot) => number
}

export type Panel = {
  readonly title: string
  readonly unit: string
  readonly series: readonly Series[]
  // Whose setpoints are drawn on it
  readonly gauge?: Gauge
  readonly log?: boolean
  // Values further from zero than this are left out, so that one of them does not flatten the rest
  readonly within?: number
}

const series = (key: string, label: string, value: Series["value"]): Series => ({ key, label, value })

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

const banks = (names: readonly (keyof Snapshot["rods"])[]) =>
  names.map((name) => series(`rods${name}`, name, (s) => mean(s.rods[name])))

export const PANELS: readonly Panel[] = [
  {
    title: "Power",
    unit: "% (log)",
    gauge: "power",
    log: true,
    series: [
      series("power", "Reactor power", (s) => s.power),
      series("decayHeat", "Decay heat", (s) => s.decayHeat),
    ],
  },
  {
    title: "Count rate",
    unit: "counts/s (log)",
    gauge: "countRate",
    log: true,
    series: [series("countRate", "Source range", (s) => s.countRate)],
  },
  { title: "Reactivity", unit: "pcm", series: [series("reactivity", "Reactivity", (s) => s.reactivity)] },
  { title: "Boron concentration", unit: "ppm", series: [series("boron", "Boron", (s) => s.boron)] },
  {
    title: "Iodine and xenon",
    unit: "pcm",
    series: [series("iodine", "Iodine", (s) => s.iodine), series("xenon", "Xenon", (s) => s.xenon)],
  },
  {
    title: "Reactor period",
    unit: "s (log), gaps if negative, infinite or over 1000 s",
    gauge: "period",
    log: true,
    // The end of the scale on the board
    within: 1000,
    // An infinite period is a gap
    series: [series("period", "Period", (s) => s.period ?? Number.NaN)],
  },
  {
    title: "Temperatures",
    unit: "°C",
    gauge: "coolantAverage",
    series: [
      series("coolantAverage", "Coolant average", (s) => s.coolantAverage),
      series("hotLeg", "Hot leg", (s) => s.hotLeg),
      series("coldLeg", "Cold leg", (s) => s.coldLeg),
    ],
  },
  { title: "Delta T", unit: "K", gauge: "deltaT", series: [series("deltaT", "Delta T", (s) => s.deltaT)] },
  { title: "Fuel temperature", unit: "°C", series: [series("fuel", "Fuel", (s) => s.fuel)] },
  {
    title: "Primary pressure",
    unit: "bar",
    gauge: "pressure",
    series: [
      series("pressure", "Pressure", (s) => s.pressure),
      series("pressureSetpoint", "Control setpoint", (s) => s.pressureSetpoint),
    ],
  },
  {
    title: "Pressurizer level",
    unit: "%",
    series: [series("pressurizerLevel", "Level", (s) => s.pressurizerLevel)],
  },
  { title: "Coolant flow", unit: "%", gauge: "flow", series: [series("flow", "Flow", (s) => s.flow)] },
  {
    title: "Margin to boiling",
    unit: "K",
    gauge: "marginToBoiling",
    series: [series("marginToBoiling", "Margin", (s) => s.marginToBoiling)],
  },
  { title: "Control banks", unit: "% withdrawn", series: banks(["A", "B", "C", "D"]) },
  { title: "Shutdown banks", unit: "% withdrawn", series: banks(["SA", "SB", "SC", "SD", "SE"]) },
  {
    title: "Steam pressure",
    unit: "bar",
    series: [series("steamPressure", "Steam", (s) => s.steamPressure)],
  },
  {
    title: "Steam generator level",
    unit: "%",
    gauge: "steamGeneratorLevel",
    series: [
      series("steamGeneratorLevel", "Level", (s) => s.steamGeneratorLevel),
      series("programmedLevel", "Programmed level", (s) => s.programmedLevel),
    ],
  },
  {
    title: "Steam and feedwater flow",
    unit: "kg/s",
    series: [
      series("steamFlow", "Steam", (s) => s.steamFlow),
      series("feedwaterFlow", "Feedwater", (s) => s.feedwaterFlow),
    ],
  },
]

const COLUMNS: readonly Series[] = PANELS.flatMap((panel) => panel.series)

const same = (a: Limit) => (b: Limit) =>
  a.gauge === b.gauge && a.level === b.level && a.side === b.side && a.at === b.at

// A graph shows a reading, so the setpoints of both gauges of reactor power go on the power graph
const onGraph = ({ gauge, level, side, at }: Limit): Limit => ({ gauge: readingOf(gauge), level, side, at })

// The engine's setpoints, one line each: two protections may share one. The block points are not among them
export const SETPOINTS: readonly Limit[] = Object.values(LIMITS)
  .map(onGraph)
  .filter((limit, i, all) => all.findIndex(same(limit)) === i)

export type Sample = {
  // Seconds since the run started
  readonly time: number
  readonly plantTime: number
  // In the order of the panels' series
  readonly values: readonly number[]
  // In the order of SETPOINTS
  readonly watched: readonly boolean[]
}

export type Marker = {
  readonly time: number
  readonly kind: "alarm" | "scram" | "preset"
  readonly text: string
}

export type Recording = { readonly samples: readonly Sample[]; readonly markers: readonly Marker[] }

const marked = ({ kind }: LogEntry) => kind === "alarm" || kind === "scram"

// Collects a run, second by second
export function createRecorder() {
  const samples: Sample[] = []
  const markers: Marker[] = []
  let entries = 0
  let plantTime = 0

  const observe = (snapshot: Snapshot, time: number) => {
    // A newly loaded preset starts plant time and the log again
    if (snapshot.plantTime < plantTime) {
      entries = 0
      markers.push({ time, kind: "preset", text: `Loaded preset ${snapshot.preset}` })
    }
    plantTime = snapshot.plantTime
    const offset = time - Math.round(plantTime)
    for (const entry of snapshot.log.slice(entries))
      if (marked(entry))
        markers.push({ time: offset + entry.time, kind: entry.kind as Marker["kind"], text: entry.text })
    entries = snapshot.log.length
    const limits = snapshot.limits.map(onGraph)
    samples.push({
      time,
      plantTime,
      values: COLUMNS.map((column) => column.value(snapshot)),
      watched: SETPOINTS.map((setpoint) => limits.some(same(setpoint))),
    })
  }

  return { observe, recording: (): Recording => ({ samples, markers }) }
}

// A change of this part of a series' whole range is worth a point of its own
const DETAIL = 0.005
// Longest stretch without a point: this part of the run, and never under a second
const POINTS_AT_LEAST = 1000

type Scale = (value: number) => number

// What is not drawn is a gap here too, and log panels are judged by decades
function scales(): Scale[] {
  return PANELS.flatMap((panel) =>
    panel.series.map(() => {
      const within = panel.within ?? Number.POSITIVE_INFINITY
      const drawn = (value: number) => (Math.abs(value) <= within ? value : Number.NaN)
      if (!panel.log) return drawn
      return (value: number) => Math.log10(value > 0 ? drawn(value) : Number.NaN)
    }),
  )
}

function steps(rows: readonly (readonly number[])[]): number[] {
  return COLUMNS.map((_, column) => {
    let low = Number.POSITIVE_INFINITY
    let high = Number.NEGATIVE_INFINITY
    for (const row of rows) {
      const value = row[column] as number
      if (value < low) low = value
      if (value > high) high = value
    }
    return (high - low) * DETAIL
  })
}

// Whether the second row differs from the first enough to be seen on a graph
function moved(kept: readonly number[], row: readonly number[], step: readonly number[]): boolean {
  return row.some((value, i) => {
    const was = kept[i] as number
    if (Number.isNaN(value) || Number.isNaN(was)) return Number.isNaN(value) !== Number.isNaN(was)
    return Math.abs(value - was) > (step[i] as number)
  })
}

const sameFlags = (a: Sample, b: Sample) => a.watched.every((flag, i) => flag === b.watched[i])

// Whether the second shows something that the last kept one does not
const changed = (
  kept: Sample,
  now: Sample,
  rows: readonly [readonly number[], readonly number[]],
  step: readonly number[],
) => moved(rows[0], rows[1], step) || !sameFlags(kept, now)

// Keeps a second where a value or a setpoint changes, with the one before it so that a jump stays a jump
export function thin(samples: readonly Sample[]): Sample[] {
  if (samples.length === 0) return []
  const scale = scales()
  const rows = samples.map((sample) => sample.values.map((value, i) => (scale[i] as Scale)(value)))
  const step = steps(rows)
  const gap = Math.max(1, Math.floor(samples.length / POINTS_AT_LEAST))
  const keep = new Set([0, samples.length - 1])
  let last = 0
  for (let i = 1; i < samples.length; i++) {
    const pair = [rows[last] as number[], rows[i] as number[]] as const
    const jumped = changed(samples[last] as Sample, samples[i] as Sample, pair, step)
    if (!jumped && i - last < gap) continue
    if (jumped) keep.add(i - 1)
    keep.add(i)
    last = i
  }
  return [...keep].sort((a, b) => a - b).map((i) => samples[i] as Sample)
}

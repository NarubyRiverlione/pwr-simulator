/**
 * PROTOTYPE. What the trends are drawn from: a sample of some readings for each second of plant time, how fast a reading
 * changes, and which red limit it reaches at that rate. It works only with readings shown before (ADR 0001).
 */
import { useEffect, useState } from "react"
import type { Snapshot } from "../../src/engine/index.ts"

const READ = {
  power: (s: Snapshot) => s.power,
  load: (s: Snapshot) => s.turbineLoad,
  level: (s: Snapshot) => s.steamGeneratorLevel,
  average: (s: Snapshot) => s.coolantAverage,
  steam: (s: Snapshot) => s.steamFlow,
  feed: (s: Snapshot) => s.feedwaterFlow,
  steamPressure: (s: Snapshot) => s.steamPressure,
  primaryPressure: (s: Snapshot) => s.pressure,
  vacuum: (s: Snapshot) => s.condenserPressure,
  deaerator: (s: Snapshot) => s.deaeratorLevel,
  bypass: (s: Snapshot) => s.bypassOpening,
  valve: (s: Snapshot) => s.feedwaterValveOpening,
  startUp: (s: Snapshot) => s.startUpFeedFlow,
  speed: (s: Snapshot) => s.rotorSpeed,
  output: (s: Snapshot) => s.electricalOutput,
} as const

export type Key = keyof typeof READ
export type Sample = { readonly t: number } & Readonly<Record<Key, number>>

const KEYS = Object.keys(READ) as Key[]
// Two hours at one a second
const MOST = 7200
// Seconds of plant time a rate is taken over
const RATE_OVER = 8
// And for a warning also over this, so that a swing that is settling gives none
const RATE_NOW = 3
// A limit further off than this is no news yet
const SOON = 150

const sampleOf = (s: Snapshot): Sample => {
  const values = Object.fromEntries(KEYS.map((key) => [key, READ[key](s)])) as Record<Key, number>
  return { t: s.plantTime, ...values }
}

export function useHistory(snapshot: Snapshot): readonly Sample[] {
  const [samples, setSamples] = useState<readonly Sample[]>([])
  useEffect(() => {
    setSamples((before) => {
      const last = before.at(-1)
      // At one time still the first sample: another plant may have been loaded
      if (!last || snapshot.plantTime < last.t || snapshot.plantTime === 0) return [sampleOf(snapshot)]
      if (snapshot.plantTime - last.t < 1) return before
      return [...before.slice(-MOST), sampleOf(snapshot)]
    })
  }, [snapshot])
  return samples
}

// Change per second of plant time
export function rateOf(samples: readonly Sample[], key: Key, over = RATE_OVER): number {
  const last = samples.at(-1)
  if (!last) return 0
  const first = samples.findLast(({ t }) => last.t - t >= over) ?? samples[0]
  return !first || last.t - first.t < RATE_NOW ? 0 : (last[key] - first[key]) / (last.t - first.t)
}

export type RedLimit = {
  readonly key: Key
  readonly name: string
  readonly unit: string
  readonly at: number
  readonly side: "below" | "above"
}

const WATCHED: Readonly<Record<string, { key: Key; name: string; unit: string }>> = {
  steamGeneratorLevel: { key: "level", name: "Steam generator level", unit: "%" },
  steamPressure: { key: "steamPressure", name: "Steam pressure", unit: "bar" },
  condenserPressure: { key: "vacuum", name: "Condenser pressure", unit: "mbar" },
  deaeratorLevel: { key: "deaerator", name: "Deaerator level", unit: "%" },
  pressure: { key: "primaryPressure", name: "Primary pressure", unit: "bar" },
  power: { key: "power", name: "Reactor power", unit: "%" },
}

export function redLimits(s: Snapshot): RedLimit[] {
  const zones = [
    ...s.limits,
    ...s.steamGeneratorZones,
    ...s.steamPressureZones,
    ...s.condenserPressureZones,
    ...s.condensateZones,
  ]
  return zones.flatMap((zone) => {
    const watched = WATCHED[zone.gauge]
    return watched && zone.level === "scram" ? [{ ...watched, at: zone.at, side: zone.side }] : []
  })
}

export type Heading = RedLimit & { readonly seconds: number }

// Reached soon at the present rate, one for each reading and the soonest first
export function headings(s: Snapshot, samples: readonly Sample[]): Heading[] {
  const last = samples.at(-1)
  if (!last || s.scram !== null) return []
  const seconds = (limit: RedLimit, over: number) =>
    (limit.at - last[limit.key]) / rateOf(samples, limit.key, over)
  const names = new Set<Key>()
  return (
    redLimits(s)
      .filter((limit) => (limit.side === "below" ? last[limit.key] > limit.at : last[limit.key] < limit.at))
      // Pressure control turns a swing of the primary pressure by itself
      .filter(({ key }) => key !== "primaryPressure" || !s.pressureControl)
      .filter((limit) => seconds(limit, RATE_NOW) > 0 && seconds(limit, RATE_OVER) > 0)
      .map((limit) => ({ ...limit, seconds: Math.max(seconds(limit, RATE_NOW), seconds(limit, RATE_OVER)) }))
      .filter((limit) => limit.seconds < SOON)
      .sort((a, b) => a.seconds - b.seconds)
      .filter(({ key }) => !names.has(key) && names.add(key))
  )
}

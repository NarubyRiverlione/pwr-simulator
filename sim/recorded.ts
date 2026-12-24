/**
 * Recorded golden runs: a run's main values over time are committed as JSON and compared with a tolerance
 * (ADR 0009). `RECORD=1 pnpm test:sim:golden` writes them anew; only do that for an intended change.
 */
import { readFileSync, writeFileSync } from "node:fs"
import type { Snapshot } from "../src/engine/index.ts"

// A main value of a run and how far it may be off: absolute, or relative for values over many decades
export type Recorded = {
  readonly value: (snapshot: Snapshot) => number
  readonly within: number
  readonly relative?: boolean
}

// Rounded well below the tolerances, so the file stays readable
const rounded = (value: number) => Number(value.toPrecision(7))

// Returns what differs from the recording, nothing if the run matches it
export function compareRecorded(
  file: URL,
  samples: readonly Snapshot[],
  values: Readonly<Record<string, Recorded>>,
  record = process.env.RECORD === "1",
): string[] {
  const series = Object.fromEntries(
    Object.entries(values).map(([name, { value }]) => [name, samples.map((s) => rounded(value(s)))]),
  )
  if (record) {
    writeFileSync(file, `${JSON.stringify(series, null, 2)}\n`)
    return []
  }
  const recorded = JSON.parse(readFileSync(file, "utf8")) as Record<string, number[]>
  return Object.entries(values).flatMap(([name, { within, relative }]) => {
    const expected = recorded[name] ?? []
    const actual = series[name] as number[]
    if (expected.length !== actual.length)
      return [`${name}: ${actual.length} samples, ${expected.length} recorded`]
    const off = actual.findIndex((value, i) => {
      const was = expected[i] as number
      return Math.abs(value - was) > within * (relative ? Math.abs(was) : 1)
    })
    return off < 0 ? [] : [`${name} at sample ${off}: ${actual[off]}, recorded ${expected[off]}`]
  })
}

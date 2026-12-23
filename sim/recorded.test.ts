import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { afterAll, describe, expect, it } from "vitest"
import { createEngine } from "../src/engine/index.ts"
import { compareRecorded } from "./recorded.ts"

const directory = mkdtempSync(join(tmpdir(), "recorded-"))
const file = pathToFileURL(join(directory, "run.json"))
const sample = createEngine("hot-standby").snapshot()
const values = {
  pressure: { value: (s: typeof sample) => s.pressure, within: 0.5 },
  countRate: { value: (s: typeof sample) => s.countRate, within: 0.01, relative: true },
}

describe("recorded runs", () => {
  afterAll(() => rmSync(directory, { recursive: true }))

  it("records the main values and accepts a run within the tolerance", () => {
    expect(compareRecorded(file, [sample, sample], values, true)).toEqual([])
    expect((JSON.parse(readFileSync(file, "utf8")) as { pressure: number[] }).pressure).toEqual([155, 155])
    const near = { ...sample, pressure: 155.4, countRate: sample.countRate * 1.009 }
    expect(compareRecorded(file, [sample, near], values, false)).toEqual([])
  })

  it("names what is outside the tolerance", () => {
    compareRecorded(file, [sample], values, true)
    const off = { ...sample, pressure: 156, countRate: sample.countRate * 1.02 }
    expect(compareRecorded(file, [off], values, false)).toEqual([
      expect.stringContaining("pressure at sample 0"),
      expect.stringContaining("countRate at sample 0"),
    ])
    expect(compareRecorded(file, [sample, sample], values, false)).toHaveLength(2)
  })
})

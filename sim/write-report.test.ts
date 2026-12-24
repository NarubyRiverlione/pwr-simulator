import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { createEngine } from "../src/engine/index.ts"
import type { Engine } from "../src/engine/index.ts"
import { findScenario, SCENARIOS } from "./scenarios.ts"
import { simulate } from "./write-report.ts"

const root = mkdtempSync(join(tmpdir(), "report-"))
const now = new Date(2026, 0, 2, 3, 4, 5)

// Pressure reads impossible from the fifth second on
const broken = (): Engine => {
  const engine = createEngine()
  return {
    ...engine,
    snapshot: () => {
      const snapshot = engine.snapshot()
      return snapshot.plantTime < 5 ? snapshot : { ...snapshot, pressure: 0 }
    },
  }
}

afterAll(() => rmSync(root, { recursive: true }))

describe("pnpm sim", () => {
  it("writes the CSV and the page of a named scenario, named by scenario and time", () => {
    const dir = join(root, "good")
    const { code, lines } = simulate("cold-withdrawal", { dir, now })
    expect(code).toBe(0)
    expect(readdirSync(dir).sort()).toEqual([
      "cold-withdrawal-2026-01-02_030405.csv",
      "cold-withdrawal-2026-01-02_030405.html",
    ])
    expect(lines.join("\n")).toContain("cold-withdrawal-2026-01-02_030405.html")
    const html = readFileSync(join(dir, "cold-withdrawal-2026-01-02_030405.html"), "utf8")
    expect(html).toContain("Alarm: Coolant cold, withdrawal blocked")
    expect(html).not.toContain("FAILED")
  })

  it("writes the report up to where a runner check failed, says what failed and exits with an error", () => {
    const dir = join(root, "bad")
    const { code, lines, html } = simulate("cold-withdrawal", { dir, now, makeEngine: broken })
    expect(code).toBe(1)
    expect(lines.at(-1)).toBe("FAILED: pressure 0 out of range at plant time 5 s")
    expect(readFileSync(html as string, "utf8")).toContain("FAILED: pressure 0 out of range")
    const csv = readFileSync(join(dir, "cold-withdrawal-2026-01-02_030405.csv"), "utf8").trim().split("\n")
    expect(csv.at(-1)?.split(",")[0]).toBe("5")
  })

  it.each([
    [undefined, "Usage: pnpm sim <name>"],
    ["no-such-run", 'Unknown scenario "no-such-run".'],
    ["toString", 'Unknown scenario "toString".'],
  ])("lists what there is for %s", (name, problem) => {
    const { code, lines } = simulate(name)
    expect(code).toBe(1)
    expect(lines[0]).toBe(problem)
    for (const scenario of Object.keys(SCENARIOS)) expect(lines.join("\n")).toContain(`  ${scenario} — `)
  })

  it("finds each scenario under its own name", () => {
    for (const [name, scenario] of Object.entries(SCENARIOS)) {
      expect(scenario.name).toBe(name)
      expect(findScenario(name)).toBe(scenario)
    }
  })
})

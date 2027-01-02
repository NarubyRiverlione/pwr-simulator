/**
 * Runs a named scenario once and writes its CSV and HTML page, also when a runner check fails partway.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import { basename } from "node:path"
import { createEngine } from "../src/engine/index.ts"
import type { Engine } from "../src/engine/index.ts"
import { toCsv } from "./csv.ts"
import { createRecorder, thin } from "./report-data.ts"
import { REPORTS_DIR, reportPaths } from "./report-paths.ts"
import { toReportHtml } from "./report.ts"
import { runScenario } from "./scenario.ts"
import { findScenario, scenarioList } from "./scenarios.ts"
import type { NamedScenario } from "./scenarios.ts"

export type Report = { readonly csv: string; readonly html: string; readonly failure?: string }

export type Options = {
  readonly dir?: string
  readonly now?: Date
  readonly makeEngine?: () => Engine
}

export function writeReport(scenario: NamedScenario, options: Options = {}): Report {
  const { dir = REPORTS_DIR, now = new Date(), makeEngine = createEngine } = options
  const recorder = createRecorder()
  let failure: string | undefined
  try {
    // A report needs one direct run; the tests compare the playback speeds
    runScenario({ ...scenario, compareSpeeds: undefined }, makeEngine, recorder.observe)
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error)
  }
  const { samples, markers } = recorder.recording()
  const kept = thin(samples)
  const paths = reportPaths(scenario.name, now, dir)
  const info = { name: scenario.name, description: scenario.description, csv: basename(paths.csv) }
  mkdirSync(dir, { recursive: true })
  writeFileSync(paths.csv, toCsv(kept))
  writeFileSync(paths.html, toReportHtml({ ...info, failure }, { samples: kept, markers }))
  return { ...paths, failure }
}

export type Outcome = { readonly code: number; readonly lines: readonly string[]; readonly html?: string }

// What `pnpm sim <name>` does, short of printing and exiting
export function simulate(name: string | undefined, options: Options = {}): Outcome {
  const scenario = name === undefined ? undefined : findScenario(name)
  if (scenario === undefined) {
    const problem = name === undefined ? "Usage: pnpm sim <name>" : `Unknown scenario "${name}".`
    return { code: 1, lines: [problem, "Available:", scenarioList()] }
  }
  const { csv, html, failure } = writeReport(scenario, options)
  const written = [`${scenario.name} -> ${csv}`, `${scenario.name} -> ${html}`]
  if (failure === undefined) return { code: 0, lines: written, html }
  return { code: 1, lines: [...written, `FAILED: ${failure}`], html }
}

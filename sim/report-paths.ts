/**
 * Where reports are written and which names are reports: <scenario>-<timestamp>.csv and .html in sim/reports.
 */
import { readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

export const REPORTS_DIR = fileURLToPath(new URL("reports", import.meta.url))

// Local time as YYYY-MM-DD_HHmmss: safe in a file name, and it sorts by time
export function timestamp(now: Date): string {
  const two = (n: number) => String(n).padStart(2, "0")
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
  return `${date}_${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`
}

// Both files of one run share a base name
export function reportPaths(scenario: string, now: Date, dir = REPORTS_DIR): { csv: string; html: string } {
  const base = join(dir, `${scenario}-${timestamp(now)}`)
  return { csv: `${base}.csv`, html: `${base}.html` }
}

// A bare file name of a report: no directory in it, not hidden
export const isReportName = (name: string) => /^\w[\w.-]*\.(html|csv)$/.test(name)

const stamp = (name: string) => /(\d{4}-\d{2}-\d{2}_\d{6})\.html$/.exec(name)?.[1]

// The newest page by the time in its name, across scenarios
export function newestReport(dir = REPORTS_DIR): string | undefined {
  let files: string[]
  try {
    files = readdirSync(dir)
  } catch {
    return undefined
  }
  return files
    .filter((name) => stamp(name) !== undefined)
    .sort((a, b) => (stamp(a) as string).localeCompare(stamp(b) as string))
    .at(-1)
}

/**
 * Serves the newest report in sim/reports, or the one named.
 * Usage: pnpm sim:serve [report.html]   (PORT env, default 4174)
 */
import { namedReport } from "./serve-helpers.ts"
import { serve } from "./serving.ts"

const argument = process.argv[2]
const chosen = argument === undefined ? undefined : namedReport(argument)

if (argument !== undefined && chosen === undefined) {
  console.error(`Not a report in sim/reports: ${argument}`)
  process.exitCode = 1
} else serve(chosen)

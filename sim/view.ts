/**
 * Runs a named scenario and serves its report, also when the run fails.
 * Usage: pnpm sim:view <name>
 */
import { basename } from "node:path"
import { serve } from "./serving.ts"
import { simulate } from "./write-report.ts"

const { code, lines, html } = simulate(process.argv[2])
for (const line of lines) console.log(line)
process.exitCode = code
if (html !== undefined) serve(basename(html))

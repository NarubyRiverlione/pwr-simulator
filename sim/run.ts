/**
 * Runs a named scenario without a screen and writes its report.
 * Usage: pnpm sim <name>
 */
import { simulate } from "./write-report.ts"

const { code, lines } = simulate(process.argv[2])
for (const line of lines) console.log(line)
process.exitCode = code

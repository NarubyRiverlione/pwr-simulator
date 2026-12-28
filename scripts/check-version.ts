/**
 * Fails when the version in package.json is not that of the milestones on GitHub (ADR 0017), read through `gh`.
 * Usage: node scripts/check-version.ts
 */
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import process from "node:process"
import { readVersion, versionOf } from "./version.ts"

const milestones = JSON.parse(
  execFileSync("gh", ["api", "repos/{owner}/{repo}/milestones?state=all&per_page=100"], { encoding: "utf8" }),
) as { title: string; state: string }[]
const expected = versionOf(milestones)
const found = readVersion(readFileSync("package.json", "utf8"))

if (found === expected) {
  console.log(`Version ${found} matches the milestones`)
} else {
  console.error(`package.json says ${found}, the milestones say ${expected}: run \`pnpm roadmap\` on dev`)
  process.exitCode = 1
}

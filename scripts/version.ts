/**
 * The version number, worked out from the milestones (ADR 0017): `0.<epic>.<step>` of the highest closed one.
 */

// Becomes 1 with the official release, when the owner asks
const OFFICIAL = 0
// `M<epic>.<step> <name>`; a milestone without a number comes after the epics (ADR 0012).
export const STEP_TITLE = /^M(\d+)\.(\d+) /
const VERSION_FIELD = /("version": *")([^"]*)"/

export function versionOf(milestones: { title: string; state: string }[]): string {
  const [epic, step] = milestones
    .filter((m) => m.state === "closed")
    .flatMap((m) => {
      const match = STEP_TITLE.exec(m.title)
      return match ? [[Number(match[1]), Number(match[2])] as const] : []
    })
    .reduce<readonly [number, number]>(
      (best, next) => ((next[0] - best[0] || next[1] - best[1]) > 0 ? next : best),
      [0, 0],
    )
  return `${String(OFFICIAL)}.${String(epic)}.${String(step)}`
}

export function readVersion(packageJson: string): string {
  const version = VERSION_FIELD.exec(packageJson)?.[2]
  if (version === undefined) throw new Error("package.json has no version")
  return version
}

// Only the number changes, so the rest of the file keeps its layout
export function withVersion(packageJson: string, version: string): string {
  readVersion(packageJson)
  return packageJson.replace(VERSION_FIELD, (_, field: string) => `${field}${version}"`)
}

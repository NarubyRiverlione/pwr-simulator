/**
 * The chapters of the operating procedure, read from docs/plant/procedure.md, which is the one place their text is
 * written (ADR 0019). The board shows it as it stands and calculates no physics (ADR 0001).
 */
import text from "../../docs/plant/procedure.md?raw"
import type { PresetId } from "../engine/index.ts"

export type Step = { page: string; action: string; check: string }

export type Chapter = {
  title: string
  // From what to what
  summary: string
  start: readonly string[]
  steps: readonly Step[]
  watch: readonly string[]
  end: readonly string[]
}

// The preset each chapter starts from, in the order of the chapters
export const CHAPTER_PRESETS = [
  "cold-shutdown",
  "hot-standby",
  "critical",
  "power-1",
  "power-10",
] as const satisfies readonly PresetId[]

// The lines under each heading that begins with this mark, by their heading
function parts(lines: readonly string[], mark: string): [string, string[]][] {
  const found: [string, string[]][] = []
  for (const line of lines) {
    if (line.startsWith(mark)) found.push([line.slice(mark.length), []])
    else found[found.length - 1]?.[1].push(line)
  }
  return found
}

const items = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith("- ")).map((line) => line.slice(2))

function step(line: string): Step[] {
  const match = /^\d+\. \*\*(.+?):\*\* (.+) → (.+)$/.exec(line)
  if (!match) return []
  const [, page = "", action = "", check = ""] = match
  return [{ page, action, check }]
}

function chapter([heading, lines]: [string, string[]]): Chapter {
  const sections = new Map(parts(lines, "### "))
  const section = (name: string) => sections.get(name) ?? []
  return {
    title: heading.replace(/^\d+\. /, ""),
    summary: lines.find((line) => line.startsWith("From ")) ?? "",
    start: items(section("Start")),
    steps: section("Steps").flatMap(step),
    watch: items(section("Watch")),
    end: items(section("End")),
  }
}

// Only a numbered heading is a chapter
export const CHAPTERS: readonly Chapter[] = parts(text.split(/\r?\n/), "## ")
  .filter(([heading]) => /^\d+\. /.test(heading))
  .map(chapter)

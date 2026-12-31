/**
 * The chapters of the operating procedure, read from docs/plant/procedure.md, which is the one place their text is
 * written (ADR 0019). The board shows it as it stands and calculates no physics (ADR 0001).
 */
import text from "../../docs/plant/procedure.md?raw"
import type { PresetId } from "../engine/index.ts"

export type Step = { page: string; action: string; check: string }

export type Table = {
  title: string
  note: readonly string[]
  head: readonly string[]
  rows: readonly (readonly string[])[]
}

export type Chapter = {
  title: string
  // From what to what
  summary: string
  start: readonly string[]
  steps: readonly Step[]
  watch: readonly string[]
  end: readonly string[]
  table: Table | null
}

// The preset each chapter starts from, in the order of the chapters
export const CHAPTER_PRESETS = [
  "cold-shutdown",
  "hot-standby",
  "critical",
  "power-1",
  "power-10",
  "power-10",
  "power-10",
  "hot-standby",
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

const cells = (line: string) =>
  line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim())

// A section with a table: its note, then the head, the rule under it and the rows
function table(title: string, lines: readonly string[] | undefined): Table | null {
  if (!lines) return null
  const [head = [], , ...rows] = lines.filter((line) => line.startsWith("|")).map(cells)
  const note = lines.filter((line) => line !== "" && !line.startsWith("|"))
  return { title, note, head, rows }
}

const XENON_TABLE_TITLE = "Xenon after a scram"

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
    table: table(XENON_TABLE_TITLE, sections.get(XENON_TABLE_TITLE)),
  }
}

// Only a numbered heading is a chapter
export const CHAPTERS: readonly Chapter[] = parts(text.split(/\r?\n/), "## ")
  .filter(([heading]) => /^\d+\. /.test(heading))
  .map(chapter)

// Chapter 2 prints it, and so does its reference card
export const XENON_TABLE = CHAPTERS.find((found) => found.table)?.table as Table

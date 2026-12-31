/**
 * The plant guide, read from docs/plant/guide.md, which is the one place its text is written (ADR 0018). Only what that
 * document uses is read: headings, paragraphs and bold. The board shows it as it stands (ADR 0001).
 */
import text from "../../docs/plant/guide.md?raw"

export type Block = {
  // 1 to 4 for a heading, 0 for a paragraph
  readonly level: number
  readonly text: string
  // Of a chapter and a component, taken from its heading
  readonly id?: string
}

// The stable name of a chapter or a component: its heading without the number, in lower case, joined with dashes
export const guideId = (heading: string) =>
  heading
    .replace(/^\d+\. /, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

// Chapters are "##" and components "####"; the title and the groups need no name
const NAMED_LEVELS: readonly number[] = [2, 4]

function block(lines: string): Block {
  const [, marks = "", heading] = /^(#{1,4}) (.+)$/.exec(lines) ?? []
  const level = marks.length
  if (heading === undefined) return { level, text: lines }
  return { level, text: heading, ...(NAMED_LEVELS.includes(level) && { id: guideId(heading) }) }
}

// A heading has its own line; the lines of a paragraph end at an empty line
export const GUIDE: readonly Block[] = text
  .replace(/\r\n/g, "\n")
  .replace(/^(#+ .*)$/gm, "\n$1\n")
  .split(/\n\s*\n/)
  .map((lines) => lines.trim())
  .filter((lines) => lines !== "")
  .map(block)

export const GUIDE_CHAPTERS = GUIDE.filter(({ level }) => level === 2)

// The blocks in runs that each begin at a heading of this level; what stands before the first one is a run of its own
export function splitAt(blocks: readonly Block[], level: number): Block[][] {
  const runs: Block[][] = []
  for (const block of blocks) {
    if (block.level === level || runs.length === 0) runs.push([])
    runs[runs.length - 1]?.push(block)
  }
  return runs
}

// The chapter whose components the diagram and the list of chapters lead to
export const COMPONENTS_CHAPTER = "the-components"

export const GUIDE_COMPONENTS =
  splitAt(GUIDE, 2)
    .find(([heading]) => heading?.id === COMPONENTS_CHAPTER)
    ?.filter(({ level }) => level === 4) ?? []

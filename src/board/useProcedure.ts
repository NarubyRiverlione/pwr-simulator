/**
 * The state of the procedure panel: whether it is open and where the operator has put it, the chapter shown and the steps ticked off. The board holds it,
 * so it stays when the page changes. A preset load shows its chapter with nothing ticked.
 */
import { useCallback, useState } from "react"
import type { PresetId } from "../engine/index.ts"
import { CHAPTER_PRESETS } from "./procedure.ts"

// The top left corner of the panel in the window, in pixels
export type Place = { left: number; top: number }

// The first chapter that starts from a preset, and the one to the highest power for a preset that none starts from
function chapterOf(preset: PresetId): number {
  const found = (CHAPTER_PRESETS as readonly PresetId[]).indexOf(preset)
  return found < 0 ? CHAPTER_PRESETS.lastIndexOf("power-10") : found
}

export function useProcedure(preset: PresetId) {
  const [open, setOpen] = useState(false)
  // Where the operator dragged the panel to; until then the style sheet places it
  const [place, move] = useState<Place | null>(null)
  const [chapter, setChapter] = useState(() => chapterOf(preset))
  // The preset "100 % power" is where chapter 7 ends, so it opens there
  const [atEnd, setAtEnd] = useState(preset === "power-100")
  // A step is its chapter and number
  const [ticks, setTicks] = useState<ReadonlySet<string>>(new Set())

  const tick = (step: string) =>
    setTicks((ticked) => {
      const next = new Set(ticked)
      if (!next.delete(step)) next.add(step)
      return next
    })
  const show = (next: number) => {
    setChapter(next)
    setAtEnd(false)
  }
  const load = useCallback((next: PresetId) => {
    setChapter(chapterOf(next))
    setAtEnd(next === "power-100")
    setTicks(new Set())
  }, [])
  return { open, setOpen, place, move, chapter, atEnd, show, ticks, tick, load }
}

export type ProcedureState = ReturnType<typeof useProcedure>

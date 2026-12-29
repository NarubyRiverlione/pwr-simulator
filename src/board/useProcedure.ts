/**
 * The state of the procedure panel: whether it is open, the chapter shown and the steps ticked off. The board holds it,
 * so it stays when the page changes. A preset load shows its chapter with nothing ticked.
 */
import { useCallback, useState } from "react"
import type { PresetId } from "../engine/index.ts"
import { CHAPTER_PRESETS } from "./procedure.ts"

// The last chapter for a preset that none starts from, such as full power
function chapterOf(preset: PresetId): number {
  const found = (CHAPTER_PRESETS as readonly PresetId[]).indexOf(preset)
  return found < 0 ? CHAPTER_PRESETS.length - 1 : found
}

export function useProcedure(preset: PresetId) {
  const [open, setOpen] = useState(false)
  const [chapter, show] = useState(() => chapterOf(preset))
  // A step is its chapter and number
  const [ticks, setTicks] = useState<ReadonlySet<string>>(new Set())

  const tick = (step: string) =>
    setTicks((ticked) => {
      const next = new Set(ticked)
      if (!next.delete(step)) next.add(step)
      return next
    })
  const load = useCallback((next: PresetId) => {
    show(chapterOf(next))
    setTicks(new Set())
  }, [])
  return { open, setOpen, chapter, show, ticks, tick, load }
}

export type ProcedureState = ReturnType<typeof useProcedure>

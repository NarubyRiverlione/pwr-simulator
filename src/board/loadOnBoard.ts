/**
 * For the tests of the board: a preset loaded without leaving the board, which only the panel of an ended session does.
 */
import { fireEvent, screen } from "@testing-library/react"
import { PRESET_NAMES } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"

const END = { limit: "boiling", time: 0, value: 343 } as const

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }))

// Ends the session of this snapshot, loads the preset from the panel and shows the snapshot again
export function loadOnBoard(show: (snapshot: Snapshot) => void, snapshot: Snapshot, preset: string) {
  show({ ...snapshot, end: END })
  if (PRESET_NAMES[snapshot.preset] === preset) press("Restart this preset")
  else {
    press("Choose another")
    press(`Load ${preset}`)
  }
  show(snapshot)
}

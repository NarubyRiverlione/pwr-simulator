/**
 * The preset button in the header and the dropdown it opens with the offered presets, the current one marked, and "New
 * session…" to the landing page. A choice, Escape or a press outside closes it.
 */
import { useEffect, useRef, useState } from "react"
import { PRESET_NAMES } from "../engine/index.ts"
import type { Command, PresetId } from "../engine/index.ts"
import { OFFERED_PRESETS } from "./offeredPresets.ts"

type Props = { preset: PresetId; send: (command: Command) => void; onNewSession?: () => void }

export function PresetMenu({ preset, send, onNewSession }: Props) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false)
    }
    const pressed = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      // Taken by the menu: the page keys leave it
      event.preventDefault()
      setOpen(false)
      toggle.current?.focus()
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", pressed)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", pressed)
    }
  }, [open])

  const load = (next: PresetId) => {
    send({ type: "loadPreset", preset: next })
    setOpen(false)
    toggle.current?.focus()
  }

  const newSession = () => {
    setOpen(false)
    onNewSession?.()
  }

  return (
    <div className="preset-menu" ref={menu}>
      <button type="button" className="game" ref={toggle} aria-expanded={open} onClick={() => setOpen(!open)}>
        Preset: {PRESET_NAMES[preset]} ▾
      </button>
      {open && (
        <fieldset>
          <legend>Preset</legend>
          {OFFERED_PRESETS.map((id) => (
            <button
              key={id}
              type="button"
              className="game"
              aria-pressed={id === preset}
              onClick={() => load(id)}
            >
              {PRESET_NAMES[id]}
            </button>
          ))}
          {onNewSession && (
            <button type="button" className="game" onClick={newSession}>
              New session…
            </button>
          )}
        </fieldset>
      )}
    </div>
  )
}

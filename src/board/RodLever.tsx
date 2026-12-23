/**
 * The spring-back lever: rods move only while it is held. It lets go when the pointer or the key is released,
 * when the pointer is lost, when the window loses focus and when the lever leaves the page.
 */
import { useCallback, useEffect, useRef } from "react"
import type { KeyboardEvent, PointerEvent } from "react"
import type { Command, Direction } from "../engine/index.ts"

const HOLD_KEYS = [" ", "Enter"]

const DIRECTIONS = [
  ["in", "In"],
  ["out", "Out"],
] as const

export function RodLever({ lever, send }: { lever: Direction | null; send: (command: Command) => void }) {
  const held = useRef<boolean>(false)

  const hold = (direction: Direction) => {
    held.current = true
    send({ type: "moveRods", direction })
  }
  const release = useCallback(() => {
    if (!held.current) return
    held.current = false
    send({ type: "releaseRods" })
  }, [send])

  useEffect(() => {
    window.addEventListener("blur", release)
    window.addEventListener("pointerup", release)
    return () => {
      window.removeEventListener("blur", release)
      window.removeEventListener("pointerup", release)
      release()
    }
  }, [release])

  return (
    <fieldset className="lever">
      <legend>Rod lever</legend>
      <div className="controls">
        {DIRECTIONS.map(([direction, label]) => (
          <button
            key={direction}
            type="button"
            aria-pressed={lever === direction}
            onPointerDown={(event: PointerEvent) => {
              if (event.button === 0) hold(direction)
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerLeave={release}
            onLostPointerCapture={release}
            onBlur={release}
            onKeyDown={(event: KeyboardEvent) => {
              if (!HOLD_KEYS.includes(event.key)) return
              event.preventDefault()
              if (!event.repeat) hold(direction)
            }}
            onKeyUp={(event: KeyboardEvent) => {
              if (HOLD_KEYS.includes(event.key)) release()
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

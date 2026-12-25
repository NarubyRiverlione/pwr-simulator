/**
 * The spring-back lever: rods move only while it is held. It lets go when the pointer or the key is released,
 * when the pointer is lost, when the window loses focus, when the lever leaves the page and when it is disabled.
 * A latching lever stays on after it is let go; the window, the page and disabling still stop it.
 */
import { useCallback, useEffect, useRef } from "react"
import type { KeyboardEvent, PointerEvent } from "react"
import type { Command, Direction } from "../engine/index.ts"

const HOLD_KEYS = [" ", "Enter"]

// SC, SD and SE have no group to pick, and the rod sequence needs neither
const NEEDS_SELECTION = "Select both a bank and a group, or the rod sequence, before moving the rods"

const DIRECTIONS = [
  ["in", "In"],
  ["out", "Out"],
] as const

type Props = {
  lever: Direction | null
  latching: boolean
  send: (command: Command) => void
  disabled: boolean
}

export function RodLever({ lever, latching, send, disabled }: Props) {
  const held = useRef<boolean>(false)
  // Read when the lever is stopped, without stopping it each time the setting changes
  const latches = useRef<boolean>(latching)
  useEffect(() => {
    latches.current = latching
  }, [latching])

  const hold = (direction: Direction) => {
    held.current = true
    send({ type: "moveRods", direction })
  }
  const release = useCallback(() => {
    if (!held.current) return
    held.current = false
    send({ type: "releaseRods" })
  }, [send])
  const stop = useCallback(() => {
    release()
    if (latches.current) send({ type: "stopRods" })
  }, [release, send])

  useEffect(() => {
    if (disabled) stop()
  }, [disabled, stop])

  useEffect(() => {
    window.addEventListener("blur", stop)
    window.addEventListener("pointerup", release)
    return () => {
      window.removeEventListener("blur", stop)
      window.removeEventListener("pointerup", release)
      stop()
    }
  }, [release, stop])

  return (
    <fieldset className="lever">
      <legend>{latching ? "Rod lever: press again to stop" : "Rod lever"}</legend>
      <div className="controls" title={disabled ? NEEDS_SELECTION : undefined}>
        {DIRECTIONS.map(([direction, label]) => (
          <button
            key={direction}
            type="button"
            disabled={disabled}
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
        {/* A setting of the lever, so it works before anything is selected */}
        <button
          type="button"
          className="latch"
          // Keeps the hint of the direction buttons off it
          title=""
          aria-pressed={latching}
          onClick={() => send({ type: "setRodLatch", on: !latching })}
        >
          Latch
        </button>
      </div>
    </fieldset>
  )
}

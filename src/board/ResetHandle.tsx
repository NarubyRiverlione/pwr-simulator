/**
 * The scram reset: a rotary handle with a spring return. It is held turned to RESET, by the pointer or by Space or
 * Enter, and resets once it has been held for the full time. Letting go earlier cancels. It springs back when it is
 * let go, when the pointer leaves it and when it or the window loses focus.
 */
import { useCallback, useEffect, useRef, useState } from "react"
import type { KeyboardEvent } from "react"

// The time the handle takes to reach RESET; the turn in styles/reactor.css takes as long
export const RESET_HOLD_MS = 1000

const HOLD_KEYS = [" ", "Enter"]

export function ResetHandle({ onReset }: { onReset: () => void }) {
  const [turned, setTurned] = useState<boolean>(false)
  const timer = useRef<number | undefined>(undefined)

  const release = useCallback(() => {
    window.clearTimeout(timer.current)
    setTurned(false)
  }, [])
  const hold = () => {
    release()
    setTurned(true)
    timer.current = window.setTimeout(onReset, RESET_HOLD_MS)
  }

  useEffect(() => {
    window.addEventListener("blur", release)
    return () => {
      window.removeEventListener("blur", release)
      release()
    }
  }, [release])

  return (
    <div className="reset-switch">
      <span aria-hidden="true">NORMAL</span>
      <span aria-hidden="true" className="reset-mark">
        RESET
      </span>
      <button
        type="button"
        aria-label="Reset scram"
        title="Hold to reset"
        className={turned ? "reset-handle turned" : "reset-handle"}
        onPointerDown={(event) => {
          if (event.button === 0) hold()
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={release}
        onBlur={release}
        onKeyDown={(event: KeyboardEvent) => {
          if (!HOLD_KEYS.includes(event.key)) return
          event.preventDefault()
          if (!event.repeat) hold()
        }}
        onKeyUp={(event: KeyboardEvent) => {
          if (HOLD_KEYS.includes(event.key)) release()
        }}
      >
        <span className="grip" />
      </button>
    </div>
  )
}

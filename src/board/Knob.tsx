/**
 * A knob marked LOWER, HOLD and RAISE that springs back to HOLD (ADR 0013). While it is turned it changes a value by
 * the real time that passes, faster the further it is turned: dragged sideways by mouse or touch, or with an arrow key
 * held, which turns it a little and then further. A key press also changes the reading by one step at once. It lets go when the pointer or the key does, when the focus goes, when
 * the tab is hidden and when it leaves the page. The engine knows nothing of real time, so the knob sends it new values.
 */
import { useCallback, useEffect, useRef, useState } from "react"
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react"
import { dragTurn, heldTravel, keyTurn, nextValue, pressedValue } from "./knobTurn.ts"

// ms between two changes while the knob is turned
const TICK_MS = 100
// Degrees from HOLD to a knob turned fully
const SWEEP = 70

const KEY_DIRECTIONS: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
}

type Grip =
  | { readonly by: "key"; readonly key: string; readonly direction: number; readonly since: number }
  | { readonly by: "pointer"; readonly id: number; readonly from: number; turn: number }

// Which way a key turns the knob; with a modifier the key belongs to the browser
function keyDirection({ key, altKey, ctrlKey, metaKey }: KeyboardEvent) {
  if (altKey || ctrlKey || metaKey) return undefined
  return KEY_DIRECTIONS[key]
}

// Whether this key is the one that turns the knob
const holds = (grip: Grip | null, key: string) => grip?.by === "key" && grip.key === key

type Props = {
  label: string
  value: number
  // The value with its unit, for assistive technology
  text: string
  min: number
  max: number
  // The value changes in whole steps of this
  step: number
  // Change per second with the knob turned fully (A)
  rate: number
  // The engine refuses what it sends: it sends also at a stop, so that the refusal shows
  refused?: boolean
  onChange: (value: number) => void
  // The knob sprang back after it changed the value
  onRelease: () => void
}

export function Knob(props: Props) {
  const [turn, setTurn] = useState(0)
  const grip = useRef<Grip | null>(null)
  // The value as turned so far, finer than a step, the value last sent and the time up to which it was turned
  const turned = useRef({ exact: 0, sent: 0, until: 0 })
  const timer = useRef<number | null>(null)
  // Read when the knob changes the value, without starting the timer anew on each snapshot
  const latest = useRef<Props>(props)
  useEffect(() => {
    latest.current = props
  })

  // Turns the value on by the real time since the last time
  const advance = useCallback(() => {
    const held = grip.current
    if (held === null) return
    const { min, max, step, rate, refused, onChange } = latest.current
    const state = turned.current
    const now = performance.now()
    let travel: number
    if (held.by === "key") {
      const seconds = (time: number) => {
        return (time - held.since) / 1000
      }
      travel = held.direction * (heldTravel(seconds(now)) - heldTravel(seconds(state.until)))
      setTurn(held.direction * keyTurn(seconds(now)))
    } else travel = held.turn * Math.abs(held.turn) * ((now - state.until) / 1000)
    state.until = now
    state.exact = Math.min(Math.max(state.exact + rate * travel, min), max)
    const stop = refused && travel !== 0 ? state.sent : null
    const value = nextValue(state.exact, state.sent, travel, { min, max, step }) ?? stop
    if (value === null) return
    state.sent = value
    onChange(value)
  }, [])

  const release = useCallback(() => {
    if (grip.current === null) return
    advance()
    grip.current = null
    if (timer.current !== null) window.clearInterval(timer.current)
    setTurn(0)
    latest.current.onRelease()
  }, [advance])

  const take = (next: Grip) => {
    // A turn ended here may have changed the value since it was last drawn
    const taken = grip.current !== null
    release()
    const value = taken ? turned.current.sent : latest.current.value
    grip.current = next
    turned.current = { exact: value, sent: value, until: performance.now() }
    timer.current = window.setInterval(advance, TICK_MS)
  }

  useEffect(() => {
    // A hidden tab may not report a lost focus, and its timers only slow down
    const hidden = () => {
      if (document.hidden) release()
    }
    window.addEventListener("blur", release)
    window.addEventListener("pagehide", release)
    document.addEventListener("visibilitychange", hidden)
    return () => {
      window.removeEventListener("blur", release)
      window.removeEventListener("pagehide", release)
      document.removeEventListener("visibilitychange", hidden)
      release()
    }
  }, [release])

  // The step a key press gives at once; a held key turns on from there
  const press = (direction: number) => {
    const { min, max, step, refused, onChange } = latest.current
    const state = turned.current
    const value = pressedValue(state.sent, direction, { min, max, step }) ?? (refused ? state.sent : null)
    if (value === null) return
    state.exact = value
    state.sent = value
    onChange(value)
  }

  const drag = (event: PointerEvent) => {
    const held = grip.current
    if (held?.by !== "pointer" || held.id !== event.pointerId) return
    advance()
    held.turn = dragTurn(event.clientX - held.from)
    setTurn(held.turn)
  }

  const pointerGone = (event: PointerEvent) => {
    if (grip.current?.by === "pointer" && grip.current.id === event.pointerId) release()
  }

  const keyDown = (event: KeyboardEvent) => {
    const direction = keyDirection(event)
    if (direction === undefined) return
    // Also keeps the board from changing the page
    event.preventDefault()
    if (event.repeat || holds(grip.current, event.key)) return
    take({ by: "key", key: event.key, direction, since: performance.now() })
    setTurn(direction * keyTurn(0))
    press(direction)
  }

  const { label, value, text, min, max } = props
  return (
    <div className="turn-knob">
      <span aria-hidden="true">LOWER</span>
      <span aria-hidden="true">HOLD</span>
      <span aria-hidden="true">RAISE</span>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
        title="Drag sideways, or hold an arrow key"
        className="turn-knob-grip"
        style={{ "--turned": `${turn * SWEEP}deg` } as CSSProperties}
        onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
          if (event.button !== 0) return
          event.currentTarget.focus()
          event.currentTarget.setPointerCapture?.(event.pointerId)
          take({ by: "pointer", id: event.pointerId, from: event.clientX, turn: 0 })
        }}
        onPointerMove={drag}
        onPointerUp={pointerGone}
        onPointerCancel={pointerGone}
        onLostPointerCapture={pointerGone}
        onBlur={release}
        onKeyDown={keyDown}
        onKeyUp={(event: KeyboardEvent) => {
          if (holds(grip.current, event.key)) release()
        }}
      />
      <span className="turn-knob-label">{label}</span>
    </div>
  )
}

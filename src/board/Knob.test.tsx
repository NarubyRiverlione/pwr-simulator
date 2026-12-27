import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Knob } from "./Knob.tsx"
import { dragTurn, heldTravel, keyTravel, keyTurn, nextValue, pressedValue } from "./knobTurn.ts"

const changed = vi.fn()
const released = vi.fn()
// The real time the knob reads, in ms
let time = 0

type HeldProps = { start: number; max?: number; step?: number; rate?: number }

export function Held({ start, max = 100, step = 1, rate = 16 }: HeldProps) {
  const [value, setValue] = useState(start)
  return (
    <Knob
      label="Test knob"
      value={value}
      text={`${value}`}
      min={0}
      max={max}
      step={step}
      rate={rate}
      onChange={(next) => {
        changed(next)
        setValue(next)
      }}
      onRelease={released}
    />
  )
}

const knob = () => screen.getByRole("slider", { name: "Test knob" })
const value = () => Number(knob().getAttribute("aria-valuenow"))
// Real time passes, seen by the knob in ticks of this many ms
const pass = (ms: number, tick = 100) => {
  for (let passed = 0; passed < ms; passed += tick) {
    time += tick
    act(() => vi.advanceTimersByTime(100))
  }
}
const grab = (clientX = 100) => fireEvent.pointerDown(knob(), { button: 0, pointerId: 1, clientX })
const drag = (clientX: number) => fireEvent.pointerMove(knob(), { pointerId: 1, clientX })
const down = (key: string, more: KeyboardEventInit = {}) => fireEvent.keyDown(knob(), { key, ...more })
const up = (key: string) => fireEvent.keyUp(knob(), { key })

describe("knob", () => {
  beforeEach(() => {
    time = 0
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] })
    vi.spyOn(performance, "now").mockImplementation(() => time)
    changed.mockClear()
    released.mockClear()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("changes nothing at HOLD, and turns by a drag to either side", () => {
    render(<Held start={50} />)
    grab()
    drag(103)
    pass(2000)
    expect(changed).not.toHaveBeenCalled()
    drag(180)
    pass(1000)
    expect(value()).toBe(66)
    drag(20)
    pass(2000)
    expect(value()).toBe(34)
    fireEvent.pointerUp(knob(), { pointerId: 1 })
    pass(2000)
    expect(value()).toBe(34)
    expect(released).toHaveBeenCalledTimes(1)
  })

  it.each([100, 500, 2000])("changes by the real time, however many ticks of %i ms it takes", (tick) => {
    render(<Held start={0} />)
    grab()
    drag(180)
    pass(2000, tick)
    expect(value()).toBe(32)
  })

  it("is faster the further it is turned, and stays within its range", () => {
    render(<Held start={50} />)
    grab()
    drag(100 + 42)
    pass(1000)
    expect(value()).toBe(54)
    drag(400)
    pass(10_000)
    expect(value()).toBe(100)
  })

  it.each([
    ["ArrowRight", 1],
    ["ArrowUp", 1],
    ["ArrowLeft", -1],
    ["ArrowDown", -1],
  ])("is turned by %s held, a little and then further", (key, direction) => {
    render(<Held start={50} />)
    // Prevented, so that the board does not change the page
    expect(down(key)).toBe(false)
    down(key, { repeat: true })
    down(key)
    pass(1000)
    expect(value()).toBe(50 + direction)
    pass(2000)
    expect(Math.abs(value() - 50)).toBeGreaterThan(10)
    up(key)
    const let_go = value()
    pass(1000)
    expect(value()).toBe(let_go)
    expect(released).toHaveBeenCalledTimes(1)
  })

  // The two knobs of the bypass valve: the opening and the pressure setpoint
  const knobs = [
    { name: "opening", start: 50, max: 100, step: 1, rate: 16 },
    { name: "setpoint", start: 50, max: 76.3, step: 0.1, rate: 8 },
  ]

  describe.each(knobs)("on the $name", ({ start, max, step, rate }) => {
    const after = (steps: number) => Number((start + steps * step).toFixed(6))

    it.each([
      ["ArrowRight", 1, 50],
      ["ArrowUp", 1, 150],
      ["ArrowLeft", -1, 300],
      ["ArrowDown", -1, 50],
    ])("gives exactly one step by a tap of %s", (key, direction, ms) => {
      render(<Held start={start} max={max} step={step} rate={rate} />)
      down(key)
      expect(value()).toBe(after(direction))
      pass(ms, 50)
      up(key)
      expect(changed).toHaveBeenCalledTimes(1)
      expect(value()).toBe(after(direction))
      expect(released).toHaveBeenCalledTimes(1)
    })

    it("gives five steps for five taps", () => {
      render(<Held start={start} max={max} step={step} rate={rate} />)
      for (let tap = 0; tap < 5; tap++) {
        down("ArrowUp")
        pass(100)
        up("ArrowUp")
      }
      expect(value()).toBe(after(5))
    })

    it("goes on from the step of the press while the key stays down, never back", () => {
      render(<Held start={start} max={max} step={step} rate={rate} />)
      down("ArrowRight")
      pass(4000)
      up("ArrowRight")
      const sent = changed.mock.calls.map(([next]) => next as number)
      expect(sent).toEqual([...sent].sort((a, b) => a - b))
      // The step of the press and the travel of the held key, in whole steps
      expect(value()).toBe(after(1 + Math.floor((rate * heldTravel(4)) / step)))
    })
  })

  it.each([
    ["ArrowRight", 41],
    ["ArrowLeft", 39],
  ])("goes by %s from between two steps to one step past the reading", (key, stepped) => {
    render(<Held start={40.4} />)
    down(key)
    up(key)
    expect(value()).toBe(stepped)
  })

  // Each start with the values a press up and a press down give; the board reads a half as the next step up
  it.each([
    [1, 21.4, 22, 20],
    [1, 21.5, 23, 21],
    [1, 21.6, 23, 21],
    [1, 21.9998, 23, 21],
    [1, 22.0002, 23, 21],
    [0.1, 40.24, 40.3, 40.1],
    [0.1, 40.25, 40.4, 40.2],
    [0.1, 40.26, 40.4, 40.2],
    // Just under a half in binary, so that the board reads 40.1
    [0.1, 40.15, 40.2, 40],
  ])("changes the reading by one step of %f from %f", (step, start, raised, lowered) => {
    for (const [key, stepped] of [
      ["ArrowUp", raised],
      ["ArrowDown", lowered],
    ] as const) {
      render(<Held start={start} step={step} />)
      down(key)
      up(key)
      expect(value()).toBe(stepped)
      cleanup()
    }
  })

  it.each([
    ["ArrowRight", 100],
    ["ArrowLeft", 0],
  ])("changes nothing by %s at the end of the range", (key, end) => {
    render(<Held start={end} />)
    down(key)
    pass(300)
    up(key)
    expect(changed).not.toHaveBeenCalled()
  })

  it("changes nothing by a tap up at a limit below 100 %", () => {
    render(<Held start={25} max={25} />)
    down("ArrowRight")
    pass(300)
    up("ArrowRight")
    expect(changed).not.toHaveBeenCalled()
  })

  it("gives no step for the repeat of a held key", () => {
    render(<Held start={50} />)
    down("ArrowRight")
    for (let i = 0; i < 20; i++) down("ArrowRight", { repeat: true })
    down("ArrowRight")
    up("ArrowRight")
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it("steps from the value last sent when another key takes over", () => {
    render(<Held start={50} />)
    down("ArrowRight")
    down("ArrowLeft")
    expect(value()).toBe(50)
  })

  it("leaves other keys and modified arrows alone", () => {
    render(<Held start={50} />)
    expect(down("a")).toBe(true)
    expect(down("ArrowRight", { altKey: true })).toBe(true)
    pass(3000)
    up("ArrowRight")
    expect(changed).not.toHaveBeenCalled()
  })

  it.each([
    ["the pointer is cancelled", () => fireEvent.pointerCancel(knob(), { pointerId: 1 })],
    ["the pointer is lost", () => fireEvent.lostPointerCapture(knob(), { pointerId: 1 })],
    ["the knob loses the focus", () => fireEvent.blur(knob())],
    ["the window loses the focus", () => fireEvent.blur(window)],
    ["the page is left", () => fireEvent.pageHide(window)],
    [
      "the tab is hidden",
      () => {
        vi.spyOn(document, "hidden", "get").mockReturnValue(true)
        fireEvent(document, new Event("visibilitychange"))
      },
    ],
  ])("springs back to HOLD when %s", (_, lose) => {
    render(<Held start={50} />)
    grab()
    drag(180)
    pass(500)
    act(() => {
      lose()
    })
    pass(5000)
    expect(value()).toBe(58)
    expect(released).toHaveBeenCalledTimes(1)
    expect(knob().style.getPropertyValue("--turned")).toBe("0deg")
  })

  it("keeps its grip while the tab is shown and through another pointer", () => {
    render(<Held start={50} />)
    grab()
    drag(180)
    fireEvent(document, new Event("visibilitychange"))
    fireEvent.pointerUp(knob(), { pointerId: 2 })
    fireEvent.pointerMove(knob(), { pointerId: 2, clientX: 0 })
    pass(1000)
    expect(value()).toBe(66)
    expect(released).not.toHaveBeenCalled()
  })

  it("lets go when it leaves the page, and takes no other button", () => {
    const { unmount } = render(<Held start={50} />)
    fireEvent.pointerDown(knob(), { button: 2, pointerId: 1, clientX: 100 })
    drag(180)
    pass(1000)
    expect(changed).not.toHaveBeenCalled()
    grab()
    drag(180)
    pass(500)
    unmount()
    expect(released).toHaveBeenCalledTimes(1)
  })
})

describe("knob turn", () => {
  it("is nothing near the middle and full at 80 pixels", () => {
    expect([0, 4, -4, 42, -42, 80, -200].map(dragTurn)).toEqual([0, 0, -0, 0.5, -0.5, 1, -1])
  })

  it("goes from a quarter to full while a key is held", () => {
    expect([0, 1, 2, 3, 9].map(keyTurn)).toEqual([0.25, 0.25, 0.625, 1, 1])
    expect(keyTravel(1)).toBeCloseTo(1 / 16, 12)
    // The sum of the square of the turn, against a fine sum
    let sum = 0
    for (let i = 0; i < 40_000; i++) sum += keyTurn((i + 0.5) / 10_000) ** 2 / 10_000
    expect(keyTravel(4)).toBeCloseTo(sum, 6)
  })

  it("comes to a whole step only past the value last sent, inside the range", () => {
    const range = { min: 5, max: 76.3, step: 0.1 }
    expect(nextValue(76.25, 76.3, -0.01, range)).toBeNull()
    expect(nextValue(76.2, 76.3, -0.01, range)).toBe(76.2)
    // A value between steps is not moved against the turn
    expect(nextValue(40.04, 40.03, 0.01, range)).toBeNull()
    expect(nextValue(76.3, 76.2, 1, range)).toBe(76.3)
    expect(nextValue(76.3, 76.3, 0, range)).toBeNull()
  })

  it("adds nothing to the step of a press for the first 0.2 s", () => {
    expect([0, 0.1, 0.2].map(heldTravel)).toEqual([0, 0, 0])
    expect(heldTravel(3)).toBeCloseTo(keyTravel(3) - keyTravel(0.2), 12)
  })

  it("steps by a press one step past the reading, without rounding faults", () => {
    const range = { min: 5, max: 76.3, step: 0.1 }
    expect(pressedValue(74.3, 1, range)).toBe(74.4)
    expect(pressedValue(74.3, -1, range)).toBe(74.2)
    expect(pressedValue(40.04, 1, range)).toBe(40.1)
    expect(pressedValue(40.04, -1, range)).toBe(39.9)
    expect(pressedValue(76.3, 1, range)).toBeNull()
    expect(pressedValue(5, -1, range)).toBeNull()
    // Above a limit that came down, a press up does not lower the value
    expect(pressedValue(40, 1, { min: 0, max: 25, step: 1 })).toBeNull()
  })

  it("goes by a press to the end of the range, never past it, though the board reads the end already", () => {
    const opening = { min: 0, max: 100, step: 1 }
    expect(pressedValue(99.7, 1, opening)).toBe(100)
    expect(pressedValue(99.7, -1, opening)).toBe(99)
    expect(pressedValue(100, 1, opening)).toBeNull()
    expect(pressedValue(0.3, -1, opening)).toBe(0)
    // With the override the end is 25 %
    expect(pressedValue(24.7, 1, { ...opening, max: 25 })).toBe(25)
    const setpoint = { min: 5, max: 76.3, step: 0.1 }
    expect(pressedValue(76.27, 1, setpoint)).toBe(76.3)
    expect(pressedValue(5.04, -1, setpoint)).toBe(5)
  })
})

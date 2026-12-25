import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RESET_HOLD_MS, ResetHandle } from "./ResetHandle.tsx"

const onReset = vi.fn()
const handle = () => screen.getByRole("button", { name: "Reset scram" })
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe("ResetHandle", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    onReset.mockClear()
    render(<ResetHandle onReset={onReset} />)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it("resets once after the full hold and stays turned until it is let go", () => {
    fireEvent.pointerDown(handle(), { button: 0 })
    wait(RESET_HOLD_MS - 1)
    expect(onReset).not.toHaveBeenCalled()
    wait(1)
    wait(RESET_HOLD_MS)
    expect(onReset).toHaveBeenCalledTimes(1)
    expect(handle().classList).toContain("turned")
    fireEvent.pointerUp(handle())
    expect(handle().classList).not.toContain("turned")
  })

  it.each([
    ["the pointer is released", () => fireEvent.pointerUp(handle())],
    ["the pointer is lost", () => fireEvent.pointerCancel(handle())],
    ["the pointer leaves", () => fireEvent.pointerOut(handle())],
    ["the handle loses focus", () => fireEvent.blur(handle())],
    ["the window loses focus", () => fireEvent.blur(window)],
  ])("cancels when %s early", (_, letGo) => {
    fireEvent.pointerDown(handle(), { button: 0 })
    wait(RESET_HOLD_MS / 2)
    act(() => {
      letGo()
    })
    wait(RESET_HOLD_MS)
    expect(onReset).not.toHaveBeenCalled()
  })

  it.each([" ", "Enter"])("is held with the %j key, which may repeat", (key) => {
    fireEvent.keyDown(handle(), { key })
    wait(RESET_HOLD_MS / 2)
    fireEvent.keyDown(handle(), { key, repeat: true })
    wait(RESET_HOLD_MS / 2)
    expect(onReset).toHaveBeenCalledTimes(1)
    fireEvent.keyUp(handle(), { key })
    expect(handle().classList).not.toContain("turned")
  })

  it("ignores a click, another mouse button and another key", () => {
    fireEvent.click(handle())
    fireEvent.pointerDown(handle(), { button: 2 })
    fireEvent.keyDown(handle(), { key: "a" })
    fireEvent.keyUp(handle(), { key: "a" })
    wait(RESET_HOLD_MS)
    expect(onReset).not.toHaveBeenCalled()
  })

  it("cancels when it leaves the page", () => {
    fireEvent.pointerDown(handle(), { button: 0 })
    cleanup()
    wait(RESET_HOLD_MS)
    expect(onReset).not.toHaveBeenCalled()
  })
})

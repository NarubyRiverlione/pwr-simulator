import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot = createEngine("power-10").snapshot()
const send = vi.fn()

// The covered controls: the page, the part of the board they are on, and what they send
const CONTROLS = [
  ["SCRAM", "reactor", "header", { type: "scram" }, true],
  ["TRIP", "turbine", '[aria-label="Turbine trip"]', { type: "tripTurbine" }, false],
  ["OPEN", "generator", '[aria-label="Generator breaker"]', { type: "openBreaker" }, false],
] as const

function show(page: string, part: string) {
  window.location.hash = `#${page}`
  const { container } = render(<Board snapshot={snapshot} send={send} />)
  return within(container.querySelector<HTMLElement>(part) as HTMLElement)
}

describe("covered controls of the plant", () => {
  beforeEach(() => send.mockClear())
  afterEach(cleanup)

  it.each(CONTROLS)("%s sends its command on one click", (name, page, part, command) => {
    fireEvent.click(show(page, part).getByRole("button", { name }))
    expect(send.mock.calls).toEqual([[command]])
  })

  // A browser turns Enter and Space on a focused native button into a click; e2e presses the real keys
  it.each(CONTROLS)("%s is a native button that takes the focus", (name, page, part) => {
    const button = show(page, part).getByRole<HTMLButtonElement>("button", { name })
    button.focus()
    expect(document.activeElement).toBe(button)
    expect([button.tagName, button.type, button.tabIndex]).toEqual(["BUTTON", "button", 0])
  })

  it.each(CONTROLS)("the cover of %s is hidden from assistive technology", (name, page, part) => {
    const covered = show(page, part).getByRole("button", { name }).parentElement
    const cover = covered?.querySelector(".cover")
    expect(cover?.getAttribute("aria-hidden")).toBe("true")
    expect(cover?.textContent).toBe("")
  })

  it.each(CONTROLS)("%s has the hazard frame only if it is SCRAM", (name, page, part, _, framed) => {
    const covered = show(page, part).getByRole("button", { name }).parentElement
    expect(covered?.classList.contains("covered")).toBe(true)
    expect(covered?.classList.contains("hazard")).toBe(framed)
  })

  it.each([
    ["RESET", "turbine"],
    ["ARM", "generator"],
  ])("%s has no cover", (name, page) => {
    show(page, "main")
    expect(screen.getByRole("button", { name }).closest(".covered")).toBeNull()
  })
})

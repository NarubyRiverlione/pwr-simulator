import { act, cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const base = createEngine().snapshot()

const snapshot: Snapshot = {
  ...base,
  rods: { ...base.rods, SA: [100, 99.8], A: [56.1, 0] },
  rodSelection: "B1",
  nextGroup: "NEXT: SHUTDOWN BANKS",
  status: ["FIRST REASON", "SECOND REASON"],
}

const send = vi.fn()
const sent = () => send.mock.calls.map(([command]) => command)
const button = (name: string) => screen.getByRole("button", { name })
const value = (name: string) => screen.getByRole("meter", { name }).getAttribute("aria-valuenow")
const OUT = { type: "moveRods", direction: "out" }
const RELEASE = { type: "releaseRods" }

// jsdom has no PointerEvent, so the button has to be set by hand
function pointerDown(element: Element, mouseButton = 0) {
  const event = createEvent.pointerDown(element)
  Object.defineProperty(event, "button", { value: mouseButton })
  fireEvent(element, event)
}

describe("Reactor panel", () => {
  beforeEach(() => {
    window.location.hash = "#reactor"
    send.mockClear()
  })
  afterEach(cleanup)

  it.each(["", "#reactor", "#primary"])("shows the status LCD on page '%s'", (address) => {
    window.location.hash = address
    render(<Board snapshot={snapshot} send={send} />)
    expect(screen.getByLabelText("Status").textContent).toBe("FIRST REASON\nSECOND REASON")
  })

  it("leaves the status LCD blank with nothing to report", () => {
    render(<Board snapshot={{ ...snapshot, status: [] }} send={send} />)
    expect(screen.getByLabelText("Status").textContent).toBe("")
  })

  it("has a column per rod group with its position and the next group", () => {
    render(<Board snapshot={snapshot} send={send} />)
    expect(screen.getAllByRole("meter")).toHaveLength(15)
    expect(value("SA1 withdrawn")).toBe("100")
    expect(value("SA2 withdrawn")).toBe("99")
    expect(value("A1 withdrawn")).toBe("56")
    expect(value("SC withdrawn")).toBe("0")
    expect(screen.getByLabelText("Next group").textContent).toBe("NEXT: SHUTDOWN BANKS")
  })

  it.each([
    [
      { power: 100, countRate: 1e10, reactivity: -0.2, period: null },
      ["100 %", "1.0e+10 counts/s", "0 pcm", "∞"],
    ],
    [
      { power: 3.02e-7, countRate: 30.17, reactivity: -4242, period: -80.4 },
      ["3.0e-7 %", "30 counts/s", "-4242 pcm", "-80 s"],
    ],
    [
      { power: 0.0012, countRate: 1200, reactivity: 79.5, period: 29.9 },
      ["0.0012 %", "1200 counts/s", "+80 pcm", "30 s"],
    ],
  ])("reads power, count rate, reactivity and period %#", (readings, shown) => {
    render(<Board snapshot={{ ...snapshot, ...readings }} send={send} />)
    const names = ["Reactor power", "Source range", "Reactivity", "Reactor period"]
    expect(names.map((name) => screen.getByRole("status", { name }).textContent)).toEqual(shown)
  })

  it("reads decay heat", () => {
    render(<Board snapshot={{ ...snapshot, decayHeat: 1.3 }} send={send} />)
    expect(screen.getByRole("status", { name: "Decay heat" }).textContent).toBe("1.3 %")
  })

  it("selects the sequence, a bank or a group", () => {
    render(<Board snapshot={snapshot} send={send} />)
    expect(button("B1").getAttribute("aria-pressed")).toBe("true")
    expect(button("Rod sequence (preferred)").getAttribute("aria-pressed")).toBe("false")
    for (const name of ["Rod sequence (preferred)", "SC", "D", "D2"]) fireEvent.click(button(name))
    expect(sent()).toEqual(
      ["sequence", "SC", "D", "D2"].map((selection) => ({ type: "selectRods", selection })),
    )
    expect(screen.queryByRole("button", { name: "SC1" })).toBeNull()
  })

  it("shows the lever as the engine holds it", () => {
    render(<Board snapshot={{ ...snapshot, lever: "in" }} send={send} />)
    expect(button("In").getAttribute("aria-pressed")).toBe("true")
    expect(button("Out").getAttribute("aria-pressed")).toBe("false")
  })

  it.each([
    ["the pointer is released", () => fireEvent.pointerUp(button("Out"))],
    ["the pointer is released elsewhere", () => fireEvent.pointerUp(window)],
    ["the pointer leaves", () => fireEvent.pointerLeave(button("Out"))],
    ["the pointer is cancelled", () => fireEvent.pointerCancel(button("Out"))],
    ["pointer capture is lost", () => fireEvent.lostPointerCapture(button("Out"))],
    ["the lever loses focus", () => fireEvent.blur(button("Out"))],
    ["the window loses focus", () => fireEvent.blur(window)],
  ])("holds the lever until %s", (_name, letGo) => {
    render(<Board snapshot={snapshot} send={send} />)
    pointerDown(button("Out"))
    expect(sent()).toEqual([OUT])
    letGo()
    letGo()
    expect(sent()).toEqual([OUT, RELEASE])
  })

  it.each([" ", "Enter"])("holds the lever with the '%s' key", (key) => {
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.keyDown(button("In"), { key })
    fireEvent.keyDown(button("In"), { key, repeat: true })
    fireEvent.keyUp(button("In"), { key })
    expect(sent()).toEqual([{ type: "moveRods", direction: "in" }, RELEASE])
  })

  it("ignores other keys and mouse buttons", () => {
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.keyDown(button("In"), { key: "a" })
    fireEvent.keyUp(button("In"), { key: "a" })
    pointerDown(button("In"), 2)
    expect(sent()).toEqual([])
  })

  it("lets go when the page changes", async () => {
    render(<Board snapshot={snapshot} send={send} />)
    pointerDown(button("Out"))
    window.location.hash = "#primary"
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
    expect(sent()).toEqual([OUT, RELEASE])
  })

  it.each([
    ["intermediate-range", "Block intermediate range high"],
    ["power-range-low", "Block power range high, low setting"],
  ] as const)("sets the %s startup block", (scram, name) => {
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.click(button(name))
    expect(sent()).toEqual([{ type: "blockScram", scram, on: true }])
  })

  it("resets the scram and sets or removes the source range block", () => {
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.click(button("Reset scram"))
    fireEvent.click(button("Block source range high"))
    cleanup()
    const state = {
      scram: "manual",
      blockedScrams: ["source-range"],
      blockableScrams: ["source-range"],
    } as const
    render(<Board snapshot={{ ...snapshot, ...state }} send={send} />)
    expect(button("Block source range high").getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByText("Scrammed").className).toContain("lit")
    const lamps = screen.getAllByText("Block available").map((lamp) => lamp.className.includes("lit"))
    expect(lamps).toEqual([true, false, false])
    fireEvent.click(button("Block source range high"))
    expect(sent()).toEqual([
      { type: "resetScram" },
      { type: "blockScram", scram: "source-range", on: true },
      { type: "blockScram", scram: "source-range", on: false },
    ])
  })
})

import { act, cleanup, createEvent, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"
import { loadOnBoard } from "./loadOnBoard.ts"
import { RESET_HOLD_MS } from "./ResetHandle.tsx"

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
    const messages = [...screen.getByLabelText("Status").children].map((message) => message.textContent)
    expect(messages).toEqual(["FIRST REASON", "SECOND REASON"])
  })

  it("leaves the status LCD blank with nothing to report", () => {
    render(<Board snapshot={{ ...snapshot, status: [] }} send={send} />)
    expect(screen.getByLabelText("Status").textContent).toBe("")
  })

  it.each([
    [1280, "side-column left"],
    [1920, "coolant-row"],
  ])("has the boron readings, and no room on the bypass, at %i px", (width, place) => {
    vi.stubGlobal("matchMedia", () => ({ matches: width < 1600 }))
    render(<Board snapshot={snapshot} send={send} />)
    const plate = screen.getByLabelText("Boron concentration").closest("section")
    expect(plate?.parentElement?.className).toBe(place)
    expect(screen.queryByLabelText("Heat to steam generators")).toBeNull()
    vi.unstubAllGlobals()
  })

  it.each([
    [null, "lamp"],
    ["steam generator level low", "lamp"],
    ["feedwater below steam flow", "lamp lit"],
  ])("lights the lamp of the feedwater scram with the first cause %s as %s", (scram, className) => {
    render(<Board snapshot={{ ...snapshot, scram }} send={send} />)
    const protections = screen.getByRole("region", { name: "Protections" })
    expect(within(protections).getByText("Feedwater below steam flow").className).toBe(className)
  })

  it("has a meter per rod group, a line per rod and the next group", () => {
    render(<Board snapshot={snapshot} send={send} />)
    expect(screen.getAllByRole("meter")).toHaveLength(15)
    expect(value("SA1 withdrawn")).toBe("100")
    expect(value("SA2 withdrawn")).toBe("99")
    expect(value("A1 withdrawn")).toBe("56")
    expect(value("SC withdrawn")).toBe("0")
    expect(screen.getByRole("meter", { name: "D2 withdrawn" }).children).toHaveLength(3)
    const group = (name: string) => screen.getByRole("meter", { name: `${name} withdrawn` }).parentElement
    expect(group("D2")?.firstElementChild?.textContent).toBe("2")
    expect(group("SC")?.firstElementChild?.textContent?.trim()).toBe("")
    expect(screen.getByLabelText("Next group").textContent).toBe("NEXT: SHUTDOWN BANKS")
  })

  it.each([
    [
      { power: 100, countRate: 1e10, reactivity: -0.2, period: null },
      ["100.0 %", "1.0e+10 counts/s", "0 pcm", "∞"],
    ],
    [
      { power: 3.02e-7, countRate: 30.17, reactivity: -4242, period: -80.4 },
      ["0.0 %", "30 counts/s", "-4242 pcm", "-80 s"],
    ],
    [
      { power: 0.0012, countRate: 1200, reactivity: 79.5, period: 29.9 },
      ["0.0 %", "1200 counts/s", "+80 pcm", "30 s"],
    ],
  ])("reads power, count rate, reactivity and period %#", (readings, shown) => {
    render(<Board snapshot={{ ...snapshot, ...readings }} send={send} />)
    const names = ["Reactor power", "Source range", "Reactivity ρ", "Reactor period"]
    expect(names.map((name) => screen.getByRole("status", { name }).textContent)).toEqual(shown)
  })

  const pressed = (name: string) => button(name).getAttribute("aria-pressed") === "true"
  const disabled = (name: string) => button(name).matches(":disabled")

  it("shows the bank and group of the selection", () => {
    render(<Board snapshot={snapshot} send={send} />)
    expect(["B", "1", "2", "A", "Rod sequence (preferred)"].map(pressed)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ])
    fireEvent.click(button("2"))
    fireEvent.click(button("Rod sequence (preferred)"))
    expect(sent()).toEqual(["B2", "sequence"].map((selection) => ({ type: "selectRods", selection })))
  })

  it("needs a group after picking a bank before the lever works", () => {
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.click(button("D"))
    expect(["D", "B", "1", "2"].map(pressed)).toEqual([true, false, false, false])
    expect([disabled("In"), disabled("Out")]).toEqual([true, true])
    expect(sent()).toEqual([])
    fireEvent.click(button("1"))
    expect(sent()).toEqual([{ type: "selectRods", selection: "D1" }])
  })

  it("keeps the selection when its own bank is picked again", () => {
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.click(button("A"))
    fireEvent.click(button("B"))
    expect([pressed("1"), disabled("Out")]).toEqual([true, false])
  })

  it("selects a bank with one group at once", () => {
    render(<Board snapshot={{ ...snapshot, rodSelection: "SC" }} send={send} />)
    expect([pressed("SC"), disabled("1"), disabled("2"), disabled("Out")]).toEqual([true, true, true, false])
    fireEvent.click(button("SD"))
    expect(sent()).toEqual([{ type: "selectRods", selection: "SD" }])
  })

  it("has no group or lever to work before a selection", () => {
    render(<Board snapshot={{ ...snapshot, rodSelection: null }} send={send} />)
    expect([disabled("1"), disabled("2"), disabled("In"), disabled("Out")]).toEqual([true, true, true, true])
    expect(disabled("Latch")).toBe(false)
  })

  it("says on the lever what to select while it cannot move", () => {
    const tooltip = () => button("Out").parentElement?.title
    render(<Board snapshot={snapshot} send={send} />)
    expect(tooltip()).toBe("")
    fireEvent.click(button("D"))
    expect(tooltip()).toContain("both a bank and a group")
  })

  it("switches the rod speed", () => {
    render(<Board snapshot={snapshot} send={send} />)
    expect(["Normal", "Fast"].map(pressed)).toEqual([true, false])
    fireEvent.click(button("Fast"))
    cleanup()
    render(<Board snapshot={{ ...snapshot, fastRods: true }} send={send} />)
    expect(["Normal", "Fast"].map(pressed)).toEqual([false, true])
    fireEvent.click(button("Normal"))
    expect(sent()).toEqual([true, false].map((fast) => ({ type: "setRodSpeed", fast })))
  })

  it("turns the latch on and off with one button", () => {
    render(<Board snapshot={snapshot} send={send} />)
    expect(pressed("Latch")).toBe(false)
    fireEvent.click(button("Latch"))
    cleanup()
    render(<Board snapshot={{ ...snapshot, latching: true }} send={send} />)
    expect(pressed("Latch")).toBe(true)
    fireEvent.click(button("Latch"))
    expect(sent().filter((command) => command.type === "setRodLatch")).toEqual(
      [true, false].map((on) => ({ type: "setRodLatch", on })),
    )
  })

  it.each([
    ["the window loses focus", () => fireEvent.blur(window)],
    ["another bank is picked", () => fireEvent.click(button("D"))],
    ["the panel goes away", () => cleanup()],
  ])("stops a latched lever when %s, not when it is let go", (_name, leave) => {
    render(<Board snapshot={{ ...snapshot, latching: true }} send={send} />)
    pointerDown(button("Out"))
    fireEvent.pointerUp(button("Out"))
    expect(sent()).toEqual([OUT, RELEASE])
    leave()
    expect(sent()).toContainEqual({ type: "stopRods" })
  })

  it("forgets a picked bank when a preset is loaded", () => {
    const view = render(<Board snapshot={snapshot} send={send} />)
    fireEvent.click(button("D"))
    loadOnBoard((next) => view.rerender(<Board snapshot={next} send={send} />), snapshot, "Cold shutdown")
    expect([pressed("D"), pressed("B")]).toEqual([false, true])
  })

  it("lets go of a held lever when another bank is picked", () => {
    render(<Board snapshot={snapshot} send={send} />)
    pointerDown(button("Out"))
    fireEvent.click(button("D"))
    expect(sent()).toEqual([OUT, RELEASE])
  })

  // Where the blinking dash of a group's rods sits, counted in pixels from the bottom
  const blinking = (name: string) =>
    [
      ...screen.getByRole("meter", { name: `${name} withdrawn` }).querySelectorAll<HTMLElement>(".rod-next"),
    ].map((dash) => dash.style.bottom)

  it.each([
    ["the next dash to light when withdrawing", "out", 56.1, "132px"],
    ["the top lit dash when inserting", "in", 56.1, "126px"],
    ["the top lit dash when dropping", null, 100, "234px"],
    ["the bottom dash when nearly in", "in", 1, "0px"],
    ["the top dash when nearly out", "out", 99.9, "234px"],
  ] as const)("blinks %s", (_name, direction, percent, bottom) => {
    const rods = { ...snapshot.rods, B: [percent, 0] }
    // The direction comes from the rods, not the lever: they finish a step after it has sprung back
    const movingOut = direction === "out" ? ["B1"] : []
    render(<Board snapshot={{ ...snapshot, rods, movingOut, moving: ["B1"], speed: 1 }} send={send} />)
    expect(blinking("B1")).toEqual([bottom, bottom, bottom, bottom])
    expect(blinking("B2")).toEqual([])
  })

  it("blinks nothing while paused", () => {
    render(<Board snapshot={{ ...snapshot, moving: ["B1"], speed: 0 }} send={send} />)
    expect(blinking("B1")).toEqual([])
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
    vi.useFakeTimers()
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.pointerDown(button("Reset scram"), { button: 0 })
    act(() => vi.advanceTimersByTime(RESET_HOLD_MS))
    vi.useRealTimers()
    fireEvent.click(button("Block source range high"))
    cleanup()
    const state = {
      blockedScrams: ["source-range"],
      blockableScrams: ["source-range"],
    } as const
    render(<Board snapshot={{ ...snapshot, ...state }} send={send} />)
    expect(button("Block source range high").getAttribute("aria-pressed")).toBe("true")
    const lamps = screen.getAllByText("Block available").map((lamp) => lamp.className.includes("lit"))
    expect(lamps).toEqual([true, false, false])
    fireEvent.click(button("Block source range high"))
    expect(sent()).toEqual([
      { type: "resetScram" },
      { type: "blockScram", scram: "source-range", on: true },
      { type: "blockScram", scram: "source-range", on: false },
    ])
  })

  it("reads the boron concentration, and the amount so far of an injection", () => {
    const lcd = (name: string) => screen.getByRole("status", { name }).textContent
    render(<Board snapshot={{ ...snapshot, boron: 824.887 }} send={send} />)
    expect([lcd("Boron concentration"), lcd("Injected")]).toEqual(["824.89 ppm", "—"])
    cleanup()
    const injection = { kind: "dilute", litres: 1000, injected: 999.96 } as const
    render(<Board snapshot={{ ...snapshot, injection }} send={send} />)
    expect(lcd("Injected")).toBe("999 L")
  })

  const position = (water: number) =>
    screen.getByRole<HTMLInputElement>("radio", { name: new RegExp(`^${water} L`) })
  const positions = () => screen.getAllByRole<HTMLInputElement>("radio")
  const marks = () => positions().map((radio) => radio.getAttribute("aria-label"))

  it("starts the chosen injection with the amount of the switch, and stops it", () => {
    render(<Board snapshot={snapshot} send={send} />)
    const printed = [
      "100 L of water, 15 L of boric acid",
      "250 L of water, 30 L of boric acid",
      "1000 L of water, 150 L of boric acid",
      "5000 L of water, 750 L of boric acid",
      "25000 L of water, 3500 L of boric acid",
    ]
    expect(marks()).toEqual(printed)
    expect(position(250).checked).toBe(true)
    fireEvent.click(button("Start"))
    fireEvent.click(screen.getByText("750"))
    fireEvent.click(button("Dilute"))
    expect(marks()).toEqual(printed)
    expect(position(5000).checked).toBe(true)
    fireEvent.click(button("Start"))
    fireEvent.click(screen.getByText("100"))
    fireEvent.click(button("Start"))
    fireEvent.click(button("Stop"))
    expect(sent()).toEqual([
      { type: "startInjection", kind: "borate", litres: 30 },
      { type: "startInjection", kind: "dilute", litres: 5000 },
      { type: "startInjection", kind: "dilute", litres: 100 },
      { type: "stopInjection" },
    ])
  })

  it("locks the switch on the running injection, and keeps its position afterwards", () => {
    const injection = { kind: "dilute", litres: 1000, injected: 12 } as const
    const { rerender } = render(<Board snapshot={{ ...snapshot, injection }} send={send} />)
    const locked = () =>
      [button("Borate"), button("Dilute"), ...positions()].map((el) => el.matches(":disabled"))
    expect(new Set(locked())).toEqual(new Set([true]))
    expect([pressed("Dilute"), position(1000).checked]).toEqual([true, true])
    expect(button("Stop").matches(":disabled")).toBe(false)
    rerender(<Board snapshot={snapshot} send={send} />)
    expect(new Set(locked())).toEqual(new Set([false]))
    expect([pressed("Dilute"), position(1000).checked]).toEqual([true, true])
  })

  it("points the switch at no position for an amount it does not have", () => {
    const injection = { kind: "borate", litres: 33, injected: 1 } as const
    render(<Board snapshot={{ ...snapshot, injection }} send={send} />)
    expect(positions().some((radio) => radio.checked)).toBe(false)
  })

  it("keeps the page while an arrow key is used on the switch", () => {
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.keyDown(position(250), { key: "ArrowRight" })
    expect(window.location.hash).toBe("#reactor")
  })
})

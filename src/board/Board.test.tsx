import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"
import { loadOnBoard } from "./loadOnBoard.ts"

const snapshot: Snapshot = {
  ...createEngine().snapshot(),
  plantTime: 3725.4,
  speed: 10,
  log: [{ time: 65, kind: "action", text: "Loaded preset: Cold shutdown" }],
}

const send = vi.fn()

const heading = () => screen.getByRole("heading", { level: 1 }).textContent
const button = (name: string) => screen.getByRole("button", { name })
// The address changes are delivered asynchronously
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))

async function press(key: string, modifiers: KeyboardEventInit = {}) {
  fireEvent.keyDown(window, { key, ...modifiers })
  await settle()
}

describe("Board", () => {
  beforeEach(() => {
    window.location.hash = ""
    send.mockClear()
  })
  afterEach(cleanup)

  it.each([
    "",
    "#secondary-overview",
    "#reactor",
    "#primary",
    "#steam-generation",
    "#secondary",
    "#turbine",
    "#generator",
  ])("has the header on page '%s'", (address) => {
    window.location.hash = address
    render(<Board snapshot={snapshot} send={send} />)
    expect(screen.getByLabelText("Plant time").textContent).toBe("01:02:05")
    expect(button("10×").getAttribute("aria-pressed")).toBe("true")
    expect(button("Back to main")).toBeTruthy()
    expect(button("Event log").getAttribute("aria-expanded")).toBe("false")
    expect(button("Primary")).toBeTruthy()
    expect(screen.getByRole("status", { name: "Current reactivity" })).toBeTruthy()
    expect(screen.getByRole("status", { name: "Current reactor period" })).toBeTruthy()
    // The commit depends on where the tests run, the version on the milestones
    expect(screen.getByTitle("Version and commit of this build").textContent).toMatch(
      /^\d+\.\d+\.\d+ \(.+\)$/,
    )
  })

  it.each([
    [{ reactivity: 0.42, period: null }, "+0.4 pcm", "∞"],
    [{ reactivity: -0.04, period: -2400.2 }, "0.0 pcm", "-2400 s"],
  ])("reads reactivity and period in the header, named apart from the reactor page %#", (values, pcm, s) => {
    window.location.hash = "#reactor"
    render(<Board snapshot={{ ...snapshot, ...values }} send={send} />)
    const read = (name: string) => screen.getByRole("status", { name })
    expect(read("Current reactivity").textContent).toBe(pcm)
    expect(read("Current reactor period").textContent).toBe(s)
    expect(screen.getByTitle("Reactivity").textContent).toBe(`ρ${pcm}`)
    expect(screen.getByTitle("Reactor period").textContent).toBe(`T${s}`)
    // The readouts of the Neutrons plate are still found by their own names alone
    expect(read("Reactivity ρ")).toBeTruthy()
    expect(read("Reactor period")).toBeTruthy()
  })

  it("sends playback speed and preset commands", () => {
    const view = render(<Board snapshot={snapshot} send={send} />)
    for (const name of ["Pause", "1×", "10×", "60×", "300×"]) fireEvent.click(button(name))
    const show = (next: Snapshot) => view.rerender(<Board snapshot={next} send={send} />)
    for (const name of ["Hot standby", "Critical"]) loadOnBoard(show, snapshot, name)
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      ...[0, 1, 10, 60, 300].map((speed) => ({ type: "setSpeed", speed })),
      { type: "loadPreset", preset: "hot-standby" },
      { type: "loadPreset", preset: "critical" },
    ])
  })

  it("asks for the landing page with Back to main, and sends the plant nothing", () => {
    const back = vi.fn()
    render(<Board snapshot={snapshot} send={send} onBackToMain={back} />)
    fireEvent.click(button("Back to main"))
    expect(back).toHaveBeenCalledOnce()
    expect(send).not.toHaveBeenCalled()
  })

  it("opens and closes the event log, closed by default", () => {
    render(<Board snapshot={snapshot} send={send} />)
    expect(screen.queryByRole("complementary")).toBeNull()
    fireEvent.click(button("Event log"))
    expect(screen.getByRole("complementary").textContent).toContain("00:01:05 Loaded preset: Cold shutdown")
    fireEvent.click(button("Event log"))
    expect(screen.queryByRole("complementary")).toBeNull()
  })

  it("takes the page from the address and falls back to the primary overview", () => {
    window.location.hash = "#primary"
    render(<Board snapshot={snapshot} send={send} />)
    expect(heading()).toBe("Primary loop")
    expect(screen.getByRole("banner").contains(screen.getByRole("heading", { level: 1 }))).toBe(true)
    cleanup()
    window.location.hash = "#nowhere"
    render(<Board snapshot={snapshot} send={send} />)
    expect(heading()).toBe("Primary overview")
  })

  it.each([
    ["ArrowRight", "#secondary-overview"],
    ["PageDown", "#secondary-overview"],
    ["ArrowLeft", "#generator"],
    ["PageUp", "#generator"],
  ])("moves with %s from the primary overview to %s", async (key, address) => {
    render(<Board snapshot={snapshot} send={send} />)
    await press(key)
    expect(window.location.hash).toBe(address)
  })

  it("passes every page in order with the arrow keys", async () => {
    render(<Board snapshot={snapshot} send={send} />)
    const titles = []
    for (let page = 0; page < 8; page++) {
      titles.push(heading())
      await press("ArrowRight")
    }
    expect(titles).toEqual([
      "Primary overview",
      "Secondary overview",
      "Reactor",
      "Primary loop",
      "Steam generation",
      "Secondary loop",
      "Turbine",
      "Generator",
    ])
    expect(heading()).toBe("Primary overview")
  })

  it.each([
    ["", "Primary"],
    ["#secondary-overview", "Secondary"],
    ["#steam-generation", null],
  ])("lights the header button of the overview shown on page '%s'", (address, lit) => {
    window.location.hash = address
    render(<Board snapshot={snapshot} send={send} />)
    for (const name of ["Primary", "Secondary"])
      expect(button(name).getAttribute("aria-pressed")).toBe(String(name === lit))
  })

  it("opens the secondary overview with its button", async () => {
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.click(button("Secondary"))
    await settle()
    expect(heading()).toBe("Secondary overview")
  })

  it("goes to the primary overview with Esc and with the overview button", async () => {
    window.location.hash = "#primary"
    render(<Board snapshot={snapshot} send={send} />)
    await press("Escape")
    expect(heading()).toBe("Primary overview")
    await press("ArrowRight")
    fireEvent.click(button("Primary"))
    await settle()
    expect(heading()).toBe("Primary overview")
  })

  it.each([
    ["1", "Digit1", "Primary overview", "1"],
    ["&", "Digit1", "Primary overview", "1"],
    ["é", "Digit2", "Secondary overview", "2"],
    ["3", "Numpad3", "Reactor", "3"],
    ["4", "Digit4", "Primary loop", "4"],
    ["5", "Digit5", "Steam generation", "5"],
    ["6", "Digit6", "Secondary loop", "6"],
    ["7", "Digit7", "Turbine", "7"],
    ["8", "Digit8", "Generator", "8"],
  ])("opens with the key %s (%s) the page %s, marked %s", async (key, code, title, mark) => {
    window.location.hash = "#nowhere"
    render(<Board snapshot={snapshot} send={send} />)
    await press(key, { code })
    expect(heading()).toBe(title)
    expect(screen.getByTitle("Keyboard shortcut of this page").textContent).toBe(mark)
  })

  it("leaves modified and other keys to the browser", async () => {
    render(<Board snapshot={snapshot} send={send} />)
    await press("ArrowLeft", { altKey: true })
    await press("a")
    expect(window.location.hash).toBe("")
  })
})

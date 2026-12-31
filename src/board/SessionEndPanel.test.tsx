import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { LogEntry, SessionLimit, Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const log: LogEntry[] = Array.from({ length: 12 }, (_, i) => ({
  time: i,
  kind: "action",
  text: `Entry ${i}`,
}))
const running: Snapshot = { ...createEngine("hot-standby").snapshot(), log }
const ended: Snapshot = { ...running, end: { limit: "boiling", time: 3725.4, value: 342.6 } }

const send = vi.fn()

const button = (name: string) => screen.getByRole("button", { name })
const panel = () => screen.queryByRole("region", { name: /at 01:02:05/ })
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
const show = (snapshot: Snapshot) => render(<Board snapshot={snapshot} send={send} />)

describe("end of a session", () => {
  beforeEach(() => {
    window.location.hash = ""
    send.mockClear()
  })
  afterEach(cleanup)

  it("shows nothing while the session runs", () => {
    show(running)
    expect(screen.queryByText(/Session ended/)).toBeNull()
    expect(screen.queryByRole("button", { name: "Restart this preset" })).toBeNull()
  })

  it.each<[SessionLimit, number, string]>([
    ["boiling", 342.6, "Coolant boiling at the core outlet at 01:02:05: 343 °C"],
    ["fuel", 1400.02, "Fuel temperature limit at 01:02:05: 1400 °C"],
    ["pressure", 190.04, "Primary pressure limit at 01:02:05: 190.0 bar"],
    ["dry", 54.97, "Steam generators dry at 01:02:05: 55.0 t of water left"],
  ])("names the %s limit, the plant time and the value", (limit, value, title) => {
    show({ ...ended, end: { limit, time: 3725.4, value } })
    expect(screen.getByRole("heading", { level: 2, name: title })).toBeTruthy()
  })

  it("lists the last ten log entries, oldest first", () => {
    show(ended)
    const entries = within(screen.getByRole("list", { name: "Last log entries" })).getAllByRole("listitem")
    expect(entries.map((entry) => entry.textContent)).toEqual(
      log.slice(2).map((entry, i) => `00:00:${String(i + 2).padStart(2, "0")} ${entry.text}`),
    )
  })

  it("restarts this preset", () => {
    show(ended)
    fireEvent.click(button("Restart this preset"))
    // Without a history it was started with no xenon, which is kept too, so that none is drawn
    expect(send).toHaveBeenCalledExactlyOnceWith({
      type: "loadPreset",
      preset: "hot-standby",
      iodineXenon: { iodine: 0, xenon: 0 },
      speedOffset: 0,
    })
  })

  it("keeps the history on a restart", () => {
    const history = { power: 80, hours: 6 }
    show({ ...ended, history })
    fireEvent.click(button("Restart this preset"))
    expect(send).toHaveBeenCalledExactlyOnceWith({
      type: "loadPreset",
      preset: "hot-standby",
      history,
      speedOffset: 0,
    })
  })

  it("keeps the speed offset on a restart", () => {
    show({ ...ended, speedOffset: -0.3 })
    fireEvent.click(button("Restart this preset"))
    expect(send).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ speedOffset: -0.3 }))
  })

  it("offers the other presets to choose from", () => {
    show(ended)
    fireEvent.click(button("Choose another"))
    expect(screen.queryByRole("button", { name: "Load Hot standby" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Load 100 % power" })).toBeNull()
    fireEvent.click(button("Load Cold shutdown"))
    fireEvent.click(button("Load Critical"))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "loadPreset", preset: "cold-shutdown" },
      { type: "loadPreset", preset: "critical" },
    ])
  })

  it("folds into a one-line bar with the limit, and opens again", () => {
    show(ended)
    fireEvent.click(button("Fold away"))
    expect(panel()).toBeNull()
    fireEvent.click(button("Session ended: Coolant boiling at the core outlet"))
    expect(panel()).toBeTruthy()
  })

  it("keeps the pages and the event log usable, folded or not", async () => {
    show(ended)
    fireEvent.keyDown(window, { key: "ArrowRight" })
    await settle()
    expect(window.location.hash).toBe("#secondary-overview")
    expect(panel()).toBeTruthy()
    fireEvent.click(button("Event log"))
    expect(screen.getByRole("complementary").textContent).toContain("Entry 0")
    fireEvent.click(button("Fold away"))
    fireEvent.click(button("Primary"))
    await settle()
    expect(window.location.hash).toBe("#primary-overview")
    expect(button("Session ended: Coolant boiling at the core outlet")).toBeTruthy()
  })

  it("leaves no trace in a new session, and opens unfolded at a later end", () => {
    const { rerender } = show(ended)
    fireEvent.click(button("Fold away"))
    rerender(<Board snapshot={running} send={send} />)
    expect(screen.queryByText(/Session ended/)).toBeNull()
    rerender(<Board snapshot={ended} send={send} />)
    expect(panel()).toBeTruthy()
  })
})

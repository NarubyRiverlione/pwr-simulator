import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const base = createEngine().snapshot()
const send = vi.fn()
const sent = () => send.mock.calls.map(([command]) => command)
const button = (name: string) => screen.getByRole("button", { name })
const lamps = () =>
  within(screen.getByRole("list", { name: "Annunciator" }))
    .getAllByRole("listitem")
    .map((tile) => [tile.textContent, tile.getAttribute("data-state")])
const board = (changes: Partial<Snapshot> = {}) => <Board snapshot={{ ...base, ...changes }} send={send} />

const scrammed: Partial<Snapshot> = {
  scram: "manual",
  alarms: [
    { id: "scram", state: "new", cause: "manual" },
    { id: "short-period", state: "cleared" },
  ],
}

// The browser's audio, as far as the horn uses it
const horns = { started: 0, stopped: 0 }
class FakeAudio {
  destination = {}
  createOscillator = () => ({
    frequency: {},
    connect: (next: unknown) => ({ connect: () => next }),
    start: () => {
      horns.started += 1
    },
  })
  createGain = () => ({ gain: {} })
  close = () => {
    horns.stopped += 1
    return Promise.resolve()
  }
}

// A window of the given width, as far as the annunciator asks about it
const windowOf = (width: number) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: width < Number(/\(width < (\d+)px\)/.exec(query)?.[1]),
  }))

describe("Annunciator", () => {
  beforeEach(() => {
    window.location.hash = ""
    send.mockClear()
    Object.assign(horns, { started: 0, stopped: 0 })
    vi.stubGlobal("AudioContext", FakeAudio)
    windowOf(1920)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it.each(["", "#reactor", "#primary"])("has a tile per alarm, SCRAM and acknowledge on '%s'", (address) => {
    window.location.hash = address
    render(board())
    expect(lamps()).toEqual([
      ["Scram", "off"],
      ["Short period, withdrawal blocked", "off"],
      ["Coolant cold, withdrawal blocked", "off"],
      ["Margin to boiling low", "off"],
      ["Pressurizer pressure low", "off"],
      ["Pressurizer pressure high", "off"],
      ["Pressurizer relief or safety valve open", "off"],
      ["Bypass near its limit", "off"],
      ["Bypass at its limit", "off"],
      ["Steam relief valve open", "off"],
      ["Steam safety valve open", "off"],
      ["Coolant flow low", "off"],
      ["Power high", "off"],
      ["Neutron level rising while shut down", "off"],
    ])
    fireEvent.click(button("SCRAM"))
    fireEvent.click(button("Acknowledge"))
    expect(sent()).toEqual([{ type: "scram" }, { type: "acknowledge" }])
  })

  it("shows each lamp state and names the first cause of a scram", () => {
    render(board(scrammed))
    expect(lamps()).toEqual([
      ["Scram: manual", "new"],
      ["Short period, withdrawal blocked", "cleared"],
      ["Coolant cold, withdrawal blocked", "off"],
      ["Margin to boiling low", "off"],
      ["Pressurizer pressure low", "off"],
      ["Pressurizer pressure high", "off"],
      ["Pressurizer relief or safety valve open", "off"],
      ["Bypass near its limit", "off"],
      ["Bypass at its limit", "off"],
      ["Steam relief valve open", "off"],
      ["Steam safety valve open", "off"],
      ["Coolant flow low", "off"],
      ["Power high", "off"],
      ["Neutron level rising while shut down", "off"],
    ])
  })

  it.each([
    [[], "off", "off"],
    [[{ id: "scram", state: "new" }], "new", "acknowledged"],
    [[{ id: "scram", state: "cleared" }], "cleared", "off"],
    [[{ id: "scram", state: "acknowledged" }], "off", "acknowledged"],
  ] as const)("folds into two master lights %#", (alarms, unacknowledged, active) => {
    render(board({ alarms }))
    fireEvent.click(button("Alarms"))
    expect(lamps()).toEqual([
      ["Unacknowledged", unacknowledged],
      ["Active", active],
    ])
    fireEvent.click(button("Alarms"))
    expect(lamps()).toHaveLength(14)
  })

  it("sounds the horn while an alarm is new, folded or not", () => {
    const { rerender } = render(board())
    expect(horns.started).toBe(0)
    rerender(board(scrammed))
    fireEvent.click(button("Alarms"))
    expect(horns).toEqual({ started: 1, stopped: 0 })
    rerender(board({ alarms: [{ id: "scram", state: "acknowledged" }] }))
    expect(horns).toEqual({ started: 1, stopped: 1 })
  })

  it.each(["", "#reactor", "#primary"])("starts folded in a narrow window on '%s'", (address) => {
    window.location.hash = address
    windowOf(1599)
    render(board())
    expect(lamps()).toHaveLength(2)
    expect(button("Alarms").getAttribute("aria-expanded")).toBe("false")
    fireEvent.click(button("Alarms"))
    expect(lamps()).toHaveLength(14)
  })

  it.each([1600, 1920])("starts unfolded in a window %s px wide", (width) => {
    windowOf(width)
    render(board())
    expect(lamps()).toHaveLength(14)
  })

  it("starts unfolded without matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined)
    render(board())
    expect(lamps()).toHaveLength(14)
  })

  it("keeps its fold on a resize and on another page", () => {
    windowOf(1440)
    const { rerender } = render(board())
    windowOf(1920)
    fireEvent(window, new Event("resize"))
    rerender(board({ plantTime: 1 }))
    expect(lamps()).toHaveLength(2)
    fireEvent.click(button("Alarms"))
    windowOf(1440)
    fireEvent(window, new Event("resize"))
    window.location.hash = "#primary"
    fireEvent(window, new Event("hashchange"))
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Primary loop")
    expect(lamps()).toHaveLength(14)
  })

  it("sounds the horn and lights the master lamps for a new alarm while folded from the start", () => {
    windowOf(1440)
    const { rerender } = render(board())
    rerender(board(scrammed))
    expect(horns.started).toBe(1)
    expect(lamps()).toEqual([
      ["Unacknowledged", "new"],
      ["Active", "acknowledged"],
    ])
  })

  it("has the lamps alone where there is no audio", () => {
    vi.stubGlobal("AudioContext", undefined)
    render(board(scrammed))
    expect(horns.started).toBe(0)
  })

  it("marks a scram, an open valve and a low margin as critical, also on the folded lights", () => {
    const tile = (name: RegExp) => screen.getByRole("listitem", { name })
    render(board(scrammed))
    expect(tile(/^Scram/).classList).toContain("critical")
    expect(tile(/^Margin to boiling low/).classList).toContain("critical")
    expect(tile(/^Pressurizer relief or safety valve open/).classList).toContain("critical")
    expect(tile(/^Steam safety valve open/).classList).toContain("critical")
    expect(tile(/^Steam relief valve open/).classList).not.toContain("critical")
    expect(tile(/^Bypass near its limit/).classList).not.toContain("critical")
    expect(tile(/^Bypass at its limit/).classList).not.toContain("critical")
    expect(tile(/^Short period/).classList).not.toContain("critical")

    fireEvent.click(button("Alarms"))
    expect(tile(/^Unacknowledged/).classList).toContain("critical")
    expect(tile(/^Active/).classList).toContain("critical")
  })

  it("leaves the folded lights yellow for a warning alone", () => {
    render(board({ alarms: [{ id: "flow-low", state: "new" }] }))
    fireEvent.click(button("Alarms"))
    expect(screen.getByRole("listitem", { name: /^Unacknowledged/ }).classList).not.toContain("critical")
    expect(screen.getByRole("listitem", { name: /^Active/ }).classList).not.toContain("critical")
  })
})

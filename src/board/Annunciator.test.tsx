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

describe("Annunciator", () => {
  beforeEach(() => {
    window.location.hash = ""
    send.mockClear()
    Object.assign(horns, { started: 0, stopped: 0 })
    vi.stubGlobal("AudioContext", FakeAudio)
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
      ["Relief or safety valve open", "off"],
      ["Coolant flow low", "off"],
      ["Power high", "off"],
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
      ["Relief or safety valve open", "off"],
      ["Coolant flow low", "off"],
      ["Power high", "off"],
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
    expect(lamps()).toHaveLength(9)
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

  it("has the lamps alone where there is no audio", () => {
    vi.stubGlobal("AudioContext", undefined)
    render(board(scrammed))
    expect(horns.started).toBe(0)
  })
})

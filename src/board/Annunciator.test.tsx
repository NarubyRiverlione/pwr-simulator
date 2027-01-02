import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ALARMS, createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"
import { loadOnBoard } from "./loadOnBoard.ts"

// Cold shutdown without the trip it starts with, so that each test lights its own tiles
const base: Snapshot = { ...createEngine().snapshot(), scram: null, alarms: [] }
const send = vi.fn()
const sent = () => send.mock.calls.map(([command]) => command)
const button = (name: string) => screen.getByRole("button", { name })
const lamps = (list: string) =>
  within(screen.getByRole("list", { name: list }))
    .getAllByRole("listitem")
    .map((tile) => [tile.textContent, tile.getAttribute("data-state")])
const ROWS = [
  "Reactor warnings",
  "Primary loop warnings",
  "Steam generation warnings",
  "Secondary loop warnings",
  "Turbine warnings",
]
const panelOpen = () => screen.queryByRole("list", { name: "Reactor warnings" }) !== null
const tile = (name: RegExp) => screen.getByRole("listitem", { name })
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

const red = (...states: string[]) =>
  ["Scram", "Turbine trip", "Boiling margin low", "Pressurizer valve open", "Steam safety open"].map(
    (text, index) => [text, states[index] ?? "off"],
  )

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

  it.each(["", "#reactor", "#primary", "#steam-generation"])(
    "has a row of red alarms, All, SCRAM and acknowledge on '%s'",
    (address) => {
      window.location.hash = address
      render(board())
      expect(lamps("Alarms")).toEqual(red())
      expect(panelOpen()).toBe(false)
      expect(button("All").getAttribute("aria-expanded")).toBe("false")
      fireEvent.click(button("SCRAM"))
      fireEvent.click(button("Acknowledge"))
      expect(sent()).toEqual([{ type: "scram" }, { type: "acknowledge" }])
    },
  )

  it.each(["", "#reactor", "#primary", "#steam-generation"])(
    "opens the warnings with All, a row per system, on '%s'",
    (address) => {
      window.location.hash = address
      render(board())
      fireEvent.click(button("All"))
      expect(button("All").getAttribute("aria-expanded")).toBe("true")
      expect(ROWS.map((row) => lamps(row).map(([text]) => text))).toEqual([
        [
          "Short period",
          "Coolant cold",
          "Coolant off programme",
          "Power high",
          "Startup scram near",
          "Neutrons rising",
          "Shutdown margin low",
        ],
        ["Pressure low", "Pressure high", "Flow low", "Delta T high", "RHR on"],
        [
          "Bypass near limit",
          "Bypass at limit",
          "Steam relief open",
          "Steam generator low",
          "Steam generator high",
        ],
        [
          "Condenser pressure high",
          "Hotwell low",
          "Hotwell high",
          "Tank low",
          "Deaerator low",
          "Deaerator high",
          "Feed pumps tripped",
        ],
        ["Lube oil low", "Gear tripped", "Seal lost", "Exhaust moisture high"],
      ])
      expect(lamps("Alarms")).toEqual(red())
      fireEvent.click(button("All"))
      expect(panelOpen()).toBe(false)
    },
  )

  it("keeps the panel open on another page, on loading a preset and on a click elsewhere", () => {
    const { rerender } = render(board())
    fireEvent.click(button("All"))
    fireEvent.click(document.body)
    window.location.hash = "#primary"
    fireEvent(window, new Event("hashchange"))
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Primary loop")
    // A preset is loaded from the end of a session, which closes the panel: opened again there
    const show = (next: Snapshot) => {
      rerender(board(next))
      if (next.end) fireEvent.click(button("All"))
    }
    loadOnBoard(show, base, "Hot standby")
    expect(sent()).toEqual([{ type: "loadPreset", preset: "hot-standby" }])
    expect(panelOpen()).toBe(true)
  })

  it("closes the panel when a session ends, and All opens it again", () => {
    const end = { limit: "boiling", time: 3725.4, value: 342.6 } as const
    const { rerender } = render(board())
    fireEvent.click(button("All"))
    rerender(board({ end }))
    expect(panelOpen()).toBe(false)
    fireEvent.click(button("All"))
    rerender(board({ end }))
    expect(panelOpen()).toBe(true)
    // A preset load ends the end: the panel stays as it is
    rerender(board())
    expect(panelOpen()).toBe(true)
    rerender(board({ end }))
    expect(panelOpen()).toBe(false)
    rerender(board())
    expect(panelOpen()).toBe(false)
    fireEvent.click(button("All"))
    fireEvent.click(button("All"))
    rerender(board({ end }))
    expect(panelOpen()).toBe(false)
  })

  it("names the full alarm, with the first cause of a scram, in the tooltip and the accessible name", () => {
    render(board(scrammed))
    fireEvent.click(button("All"))
    expect(tile(/^Scram: manual: new$/).title).toBe("Scram: manual")
    expect(tile(/^Scram: manual: new$/).textContent).toBe("Scram")
    expect(tile(/^Short period, withdrawal blocked: cleared$/).title).toBe("Short period, withdrawal blocked")
    expect(tile(/^Neutron level rising while shut down: off$/).textContent).toBe("Neutrons rising")
  })

  it("shows each lamp state", () => {
    render(
      board({
        alarms: [
          { id: "scram", state: "new" },
          { id: "margin-low", state: "cleared" },
          { id: "steam-safety-open", state: "acknowledged" },
          { id: "flow-low", state: "new" },
        ],
      }),
    )
    fireEvent.click(button("All"))
    expect(lamps("Alarms")).toEqual(red("new", "off", "cleared", "off", "acknowledged"))
    expect(lamps("Primary loop warnings")).toEqual([
      ["Pressure low", "off"],
      ["Pressure high", "off"],
      ["Flow low", "new"],
      ["Delta T high", "off"],
      ["RHR on", "off"],
    ])
  })

  it.each([
    [[], "off"],
    [[{ id: "flow-low", state: "new" }], "new"],
    [[{ id: "flow-low", state: "cleared" }], "cleared"],
    [[{ id: "flow-low", state: "acknowledged" }], "acknowledged"],
    [
      [
        { id: "flow-low", state: "acknowledged" },
        { id: "power-high", state: "cleared" },
      ],
      "cleared",
    ],
    [
      [
        { id: "short-period", state: "cleared" },
        { id: "bypass-at-limit", state: "new" },
      ],
      "new",
    ],
    [
      [
        { id: "scram", state: "new" },
        { id: "margin-low", state: "cleared" },
      ],
      "off",
    ],
    [
      [
        { id: "scram", state: "new" },
        { id: "flow-low", state: "acknowledged" },
      ],
      "acknowledged",
    ],
  ] as const)("lights All by the most urgent warning, closed and open %#", (alarms, state) => {
    render(board({ alarms }))
    const lit = () => [button("All").getAttribute("data-state"), button("All").className]
    expect(lit()).toEqual([state, `all ${state}`])
    fireEvent.click(button("All"))
    expect(lit()).toEqual([state, `all ${state}`])
  })

  it("sounds the horn while an alarm or warning is new, with the panel open or closed", () => {
    const { rerender } = render(board())
    expect(horns.started).toBe(0)
    rerender(board({ alarms: [{ id: "flow-low", state: "new" }] }))
    expect(horns).toEqual({ started: 1, stopped: 0 })
    fireEvent.click(button("All"))
    rerender(board(scrammed))
    expect(horns).toEqual({ started: 1, stopped: 0 })
    rerender(board({ alarms: [{ id: "scram", state: "acknowledged" }] }))
    expect(horns).toEqual({ started: 1, stopped: 1 })
  })

  it("has the lamps alone where there is no audio", () => {
    vi.stubGlobal("AudioContext", undefined)
    render(board(scrammed))
    expect(horns.started).toBe(0)
  })

  it("marks the tiles of the row as critical, and no warning", () => {
    render(board())
    fireEvent.click(button("All"))
    const marked = screen.getAllByRole("listitem").filter((item) => item.classList.contains("critical"))
    expect(marked.map((item) => item.textContent)).toEqual(red().map(([text]) => text))
    expect(screen.getAllByRole("listitem")).toHaveLength(ALARMS.length)
  })
})

import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ALARMS, createEngine } from "../engine/index.ts"
import type { AlarmId, AlarmState, Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = {
  ...createEngine().snapshot(),
  alarms: [],
  power: 99.6,
  fuel: 851.2,
  coolantAverage: 309.1,
  hotLeg: 325.3,
  coldLeg: 290.2,
  pressure: 155.1,
  pressurizerLevel: 25.2,
  flow: 100,
  marginToBoiling: 19.6,
  pumps: [true, true, true, false],
  residualHeatRemoval: false,
  steamPressure: 70.04,
  steamFlow: 1890.4,
  bypassOpening: 26.4,
  condenserPressure: 25.4,
  hotwellLevel: 49.96,
}

const PARTS = [
  "Reactor",
  "Pressurizer",
  "Reactor coolant pumps",
  "Residual heat removal",
  "Steam generator",
  "Bypass valve",
  "Condenser",
  "Hotwell",
]

const show = (overrides: Partial<Snapshot> = {}) =>
  render(<Board snapshot={{ ...snapshot, ...overrides }} send={vi.fn()} />)
const alarms = (...list: [AlarmId, AlarmState][]) => list.map(([id, state]) => ({ id, state }))
const lamp = (part: string, state: string) =>
  screen.queryByRole("img", { name: `${part} alarm: ${state}` }) !== null

describe("overview diagram", () => {
  beforeEach(() => {
    window.location.hash = ""
  })
  afterEach(cleanup)

  it("shows live values of the plant", () => {
    show()
    for (const [name, value] of [
      ["Power", "100 %"],
      ["Margin to boiling", "20 K"],
      ["Fuel", "851 °C"],
      ["Coolant average", "309 °C"],
      ["Hot leg", "325 °C"],
      ["Cold leg", "290 °C"],
      ["Primary pressure", "155 bar"],
      ["Pressurizer level", "25 %"],
      ["Pumps running", "3 of 4"],
      ["Coolant flow", "100 %"],
      ["Steam pressure", "70.0 bar"],
      ["Steam flow", "1890 kg/s"],
      ["Bypass valve", "26 %"],
      ["Condenser pressure", "25 mbar"],
      ["Hotwell level", "50.0 %"],
    ] as const)
      expect(screen.getByRole("group", { name }).textContent).toBe(`${name}${value}`)
    expect(screen.getByText("Out of service")).toBeTruthy()
    cleanup()
    show({ residualHeatRemoval: true })
    expect(screen.getByText("In service")).toBeTruthy()
  })

  it("shows a margin to boiling just below zero without a minus sign", () => {
    show({ marginToBoiling: -0.2 })
    expect(screen.getByRole("group", { name: "Margin to boiling" }).textContent).toBe("Margin to boiling0 K")
  })

  it.each([
    ["Reactor", "Reactor"],
    ["Pressurizer", "Primary loop"],
    ["Reactor coolant pumps", "Primary loop"],
    ["Residual heat removal", "Primary loop"],
    ["Steam generator", "Secondary loop"],
    ["Bypass valve", "Secondary loop"],
    ["Steam relief valve", "Secondary loop"],
    ["Steam safety valve", "Secondary loop"],
    ["Condenser", "Condenser"],
    ["Hotwell", "Condenser"],
  ])("opens a panel from the part %s", async (part, heading) => {
    show()
    // jsdom does not follow SVG links, so the test goes to the address the link holds
    window.location.hash = screen.getByRole("link", { name: part }).getAttribute("href") ?? ""
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(heading)
  })

  it("draws the condenser, and nothing that is not simulated", () => {
    show()
    expect(
      screen.queryByText(/turbine|vacuum|main steam|deaerator|makeup|reject|tank|feedwater in/i),
    ).toBeNull()
  })

  it("has every lamp off without alarms", () => {
    show()
    for (const part of PARTS) expect(lamp(part, "off")).toBe(true)
  })

  it.each([
    ["scram", "Reactor"],
    ["short-period", "Reactor"],
    ["coolant-cold", "Reactor"],
    ["power-high", "Reactor"],
    ["pressurizer-valve-open", "Pressurizer"],
    ["steam-relief-open", "Steam generator"],
    ["steam-safety-open", "Steam generator"],
    ["margin-low", "Reactor"],
    ["pressure-low", "Pressurizer"],
    ["pressure-high", "Pressurizer"],
    ["flow-low", "Reactor coolant pumps"],
    ["bypass-near-limit", "Bypass valve"],
    ["bypass-at-limit", "Bypass valve"],
    ["condenser-pressure-high", "Condenser"],
    ["hotwell-low", "Hotwell"],
    ["hotwell-high", "Hotwell"],
    ["tank-low", "Hotwell"],
  ] as const)("lights the lamp of the alarm %s on the %s only", (id, part) => {
    for (const state of ["new", "acknowledged", "cleared"] as const) {
      show({ alarms: alarms([id, state]) })
      expect(lamp(part, state)).toBe(true)
      for (const other of PARTS.filter((name) => name !== part)) expect(lamp(other, "off")).toBe(true)
      cleanup()
    }
  })

  it("covers every alarm of the engine", () => {
    show({ alarms: alarms(...ALARMS.map(({ id }): [AlarmId, AlarmState] => [id, "new"])) })
    expect(lamp("Reactor", "new")).toBe(true)
    expect(lamp("Pressurizer", "new")).toBe(true)
    expect(lamp("Reactor coolant pumps", "new")).toBe(true)
    expect(lamp("Steam generator", "new")).toBe(true)
    expect(lamp("Bypass valve", "new")).toBe(true)
    expect(lamp("Hotwell", "new")).toBe(true)
    // Both alarms of the bypass are yellow
    expect(screen.getByRole("img", { name: "Bypass valve alarm: new" }).classList).not.toContain("critical")
  })

  it("shows the state of the steam relief and safety valves", () => {
    const state = (name: string) => screen.getByRole("group", { name }).textContent
    show()
    expect(state("Steam relief valve")).toBe("Steam relief valveshut")
    expect(state("Steam safety valve")).toBe("Steam safety valveshut")
    cleanup()
    show({ steamReliefValveOpening: 43.2, steamSafetyValvesOpen: 2 })
    expect(state("Steam relief valve")).toBe("Steam relief valveopen 43 %")
    expect(state("Steam safety valve")).toBe("Steam safety valve2 of 5 open")
    cleanup()
    // Barely open is not shown as 0 %
    show({ steamReliefValveOpening: 0.2 })
    expect(state("Steam relief valve")).toBe("Steam relief valveopen 1 %")
  })

  it("shows the most urgent of a part's alarms", () => {
    show({ alarms: alarms(["scram", "acknowledged"], ["short-period", "cleared"]) })
    expect(lamp("Reactor", "cleared")).toBe(true)
    cleanup()
    show({ alarms: alarms(["scram", "cleared"], ["short-period", "new"]) })
    expect(lamp("Reactor", "new")).toBe(true)
  })
})

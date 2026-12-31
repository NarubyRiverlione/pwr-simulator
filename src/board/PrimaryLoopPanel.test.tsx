import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = {
  ...createEngine().snapshot(),
  pumps: [true, false, false, false],
  flow: 25,
  hotLeg: 61.2,
  coldLeg: 60.1,
  // Not the difference of the legs, so that the board is seen to calculate nothing
  deltaT: 12.3,
  coolantAverage: 60.7,
  fuel: 60.9,
  residualHeatRemoval: true,
  residualHeatRemovalBlocked: false,
}

const send = vi.fn()
const show = (overrides: Partial<Snapshot> = {}) =>
  render(<Board snapshot={{ ...snapshot, ...overrides }} send={send} />)
const text = (name: string) => screen.getByLabelText(name).textContent

describe("primary loop panel", () => {
  beforeEach(() => {
    window.location.hash = "#primary"
    send.mockClear()
  })
  afterEach(cleanup)

  it("shows flow, temperatures", () => {
    show()
    expect(text("Coolant flow")).toBe("25 %")
    expect(text("Hot leg")).toBe("61.2 °C")
    expect(text("Cold leg")).toBe("60.1 °C")
    expect(text("Delta T")).toBe("12.3 K")
    expect(text("Coolant average")).toBe("60.7 °C")
    expect(text("Reference temperature")).toBe("291.7 °C")
    expect(text("Fuel temperature")).toBe("60.9 °C")
  })

  it("shows a value just below zero without a minus sign, and keeps the sign of a real one", () => {
    show({ marginToBoiling: -0.02 })
    expect(text("Margin to boiling")).toBe("0.0 K")
    cleanup()
    show({ marginToBoiling: -1.2 })
    expect(text("Margin to boiling")).toBe("-1.2 K")
  })

  it.each([true, false])("reads decay heat on the RHR plate, in service %s", (residualHeatRemoval) => {
    show({ decayHeat: 1.3, residualHeatRemoval })
    const plate = screen.getByRole("region", { name: "Residual heat removal" })
    const reading = within(plate).getByRole("status", { name: "Decay heat" })
    expect(reading.textContent).toBe("1.3 %")
    expect(reading.className).toBe("lcd")
  })

  it("has no energy totals", () => {
    show()
    expect(screen.queryByRole("region", { name: "Energy" })).toBeNull()
    for (const name of ["Heat added", "Heat removed", "Heat stored"])
      expect(screen.queryByLabelText(name)).toBeNull()
  })

  it("lights lamps from the state of the equipment", () => {
    show()
    expect(text("Pump 1 lamp")).toBe("Running")
    expect(text("Pump 2 lamp")).toBe("Off")
    expect(text("RHR in service lamp")).toBe("In service")
    expect(text("RHR blocked lamp")).toBe("Not blocked")
    cleanup()
    show({ residualHeatRemoval: false, residualHeatRemovalBlocked: true })
    expect(text("RHR in service lamp")).toBe("Out of service")
    expect(text("RHR blocked lamp")).toBe("Blocked")
  })

  it("shows the pressurizer, its controls and its valve lamps", () => {
    show({
      pressure: 155.04,
      pressureSetpoint: 155,
      pressurizerLevel: 25.2,
      heaters: 228,
      spray: 0,
      pressureControl: true,
      pressurizerReliefValvesOpen: false,
      pressurizerSafetyValvesOpen: false,
    })
    expect(text("Primary pressure")).toBe("155.0 bar")
    expect(text("Pressure setpoint")).toBe("155.0 bar")
    expect(text("Pressurizer level")).toBe("25 %")
    expect(text("Heater power")).toBe("228 kW")
    expect(text("Spray")).toBe("0 %")
    expect(text("Pressure control lamp")).toBe("On")
    expect(text("Pressurizer relief valve lamp")).toBe("Pressurizer relief valves shut")
    expect(text("Pressurizer safety valve lamp")).toBe("Pressurizer safety valves shut")
    cleanup()
    show({ pressureControl: false, pressurizerReliefValvesOpen: true, pressurizerSafetyValvesOpen: true })
    expect(text("Pressure control lamp")).toBe("Off")
    expect(text("Pressurizer relief valve lamp")).toBe("Pressurizer relief valves open")
    expect(text("Pressurizer safety valve lamp")).toBe("Pressurizer safety valves open")
    for (const name of ["Pressure control on", "Pressure control off"])
      fireEvent.click(screen.getByRole("button", { name }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchPressureControl", on: true },
      { type: "switchPressureControl", on: false },
    ])
  })

  it("sends pump and residual heat removal commands without changing lamps itself", () => {
    show()
    for (const name of ["Start pump 2", "Stop pump 1", "RHR on", "RHR off"])
      fireEvent.click(screen.getByRole("button", { name }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchPump", pump: 1, on: true },
      { type: "switchPump", pump: 0, on: false },
      { type: "switchResidualHeatRemoval", on: true },
      { type: "switchResidualHeatRemoval", on: false },
    ])
    expect(text("Pump 2 lamp")).toBe("Off")
  })

  it.each(["", "#reactor", "#primary"])("has the status LCD on page '%s'", (address) => {
    window.location.hash = address
    show({ status: [] })
    expect(text("Status")).toBe("")
    cleanup()
    show({ status: ["Residual heat removal refused: coolant not below 177 °C"] })
    expect(text("Status")).toBe("Residual heat removal refused: coolant not below 177 °C")
  })
})

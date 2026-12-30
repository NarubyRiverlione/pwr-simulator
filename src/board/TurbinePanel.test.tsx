import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = { ...createEngine("hot-standby").snapshot(), condenserPressure: 25.4 }

const send = vi.fn()
const show = (changes: Partial<Snapshot> = {}) =>
  render(<Board snapshot={{ ...snapshot, ...changes }} send={send} />)
const text = (name: string) => screen.getByLabelText(name).textContent
const plate = (name: string) => within(screen.getByRole("region", { name }))
const pressed = (name: string) =>
  plate(name)
    .getAllByRole("button")
    .map((button) => [button.textContent, button.getAttribute("aria-pressed")])

describe("turbine panel", () => {
  beforeEach(() => {
    window.location.hash = "#turbine"
    send.mockClear()
  })
  afterEach(cleanup)

  it("has a plate per system in three columns", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Turbine")
    const columns = [...document.querySelectorAll(".plate-column")].map((column) =>
      [...column.querySelectorAll("section")].map((section) => section.getAttribute("aria-label")),
    )
    expect(columns).toEqual([
      ["Lube oil pump", "Jacking oil pump"],
      ["Turbine speed", "Turbine valve"],
      ["Condenser"],
    ])
    for (const name of ["Turbine speed", "Turbine valve"]) {
      expect(screen.getByRole("region", { name }).textContent).toContain("Not installed yet")
      expect(plate(name).queryByRole("button")).toBeNull()
    }
  })

  it("reads the pumps and their pressures", () => {
    show()
    expect(text("Lube oil pump lamp")).toBe("Running")
    expect(text("Jacking oil pump lamp")).toBe("Running")
    expect(text("Lube oil pressure")).toBe("1.1 bar")
    expect(text("Jacking oil pressure")).toBe("90 bar")
    expect(text("Condenser pressure")).toBe("25 mbar")
    expect(pressed("Lube oil pump")).toEqual([
      ["OFF", "false"],
      ["ON", "true"],
    ])
  })

  it("reads stopped pumps", () => {
    show({ lubeOilPump: false, jackingOilPump: false, lubeOilPressure: 0, jackingOilPressure: 0 })
    expect(text("Lube oil pump lamp")).toBe("Off")
    expect(text("Lube oil pressure")).toBe("0.0 bar")
    expect(text("Jacking oil pressure")).toBe("0 bar")
    expect(pressed("Jacking oil pump")).toEqual([
      ["OFF", "true"],
      ["ON", "false"],
    ])
  })

  it("has the warning limit on the scale of the lube oil pressure, and none on that of the jacking oil", () => {
    show()
    const bands = (name: string) =>
      [...screen.getByRole("img", { name }).querySelectorAll("[data-at]")].map((band) =>
        band.getAttribute("data-at"),
      )
    expect(bands("lubeOilPressure scale")).toEqual(["0.8"])
    expect(bands("jackingOilPressure scale")).toEqual([])
  })

  it("switches each pump", () => {
    show()
    for (const [name, label] of [
      ["Lube oil pump", "OFF"],
      ["Jacking oil pump", "ON"],
    ] as const)
      fireEvent.click(plate(name).getByRole("button", { name: label }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchLubeOilPump", on: false },
      { type: "switchJackingOilPump", on: true },
    ])
  })
})

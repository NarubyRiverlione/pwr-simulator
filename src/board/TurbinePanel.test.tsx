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
      ["Turbine speed", "Turning gear", "Turbine valve"],
      ["Gland steam", "Condenser"],
    ])
    expect(screen.getByRole("region", { name: "Turbine valve" }).textContent).toContain("Not installed yet")
    expect(plate("Turbine valve").queryByRole("button")).toBeNull()
  })

  it("reads the rotor speed and the turning gear", () => {
    show()
    expect(plate("Turbine speed").getByLabelText("Rotor speed").textContent).toBe("5 rpm")
    expect(text("Turning gear lamp")).toBe("Turning")
    expect(pressed("Turning gear")).toEqual([
      ["OFF", "false"],
      ["ON", "true"],
    ])
  })

  it("reads a gear that is off, with the rotor still running down and then standing", () => {
    show({ turningGear: false, rotorSpeed: 0.2 })
    expect(text("Turning gear lamp")).toBe("Off")
    expect(text("Rotor speed")).toBe("1 rpm")
    cleanup()
    show({ turningGear: false, rotorSpeed: 0 })
    expect(text("Rotor speed")).toBe("0 rpm")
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

  it("has the limit of each oil pressure on its scale", () => {
    show()
    const bands = (name: string) =>
      [...screen.getByRole("img", { name }).querySelectorAll("[data-at]")].map((band) =>
        band.getAttribute("data-at"),
      )
    expect(bands("lubeOilPressure scale")).toEqual(["0.8"])
    expect(bands("jackingOilPressure scale")).toEqual(["60"])
  })

  it("reads the gland steam, its valve and its pressure", () => {
    show()
    expect(text("Gland steam lamp")).toBe("Open")
    expect(text("Gland steam pressure")).toBe("100 mbar")
    expect(pressed("Gland steam")).toEqual([
      ["SHUT", "false"],
      ["OPEN", "true"],
    ])
    expect(screen.getByRole("img", { name: "glandSteamPressure scale" })).toBeTruthy()
    cleanup()
    show({ glandSteam: false, glandSteamPressure: 0 })
    expect(text("Gland steam lamp")).toBe("Shut")
    expect(text("Gland steam pressure")).toBe("0 mbar")
  })

  it("switches the gland steam", () => {
    show()
    for (const label of ["SHUT", "OPEN"])
      fireEvent.click(plate("Gland steam").getByRole("button", { name: label }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchGlandSteam", open: false },
      { type: "switchGlandSteam", open: true },
    ])
  })

  it("switches each pump and the turning gear", () => {
    show()
    for (const [name, label] of [
      ["Lube oil pump", "OFF"],
      ["Jacking oil pump", "ON"],
      ["Turning gear", "OFF"],
    ] as const)
      fireEvent.click(plate(name).getByRole("button", { name: label }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchLubeOilPump", on: false },
      { type: "switchJackingOilPump", on: true },
      { type: "switchTurningGear", on: false },
    ])
  })
})

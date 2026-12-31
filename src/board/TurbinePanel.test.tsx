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

  it("has the support systems in a row of plates, and the run-up in a row below it", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Turbine")
    const rows = [...document.querySelectorAll(".turbine-support, .turbine-run-up")].map((row) =>
      [...row.querySelectorAll("section")].map((section) => section.getAttribute("aria-label")),
    )
    expect(rows).toEqual([
      ["Lube oil pump", "Jacking oil pump", "Turning gear", "Gland steam", "Condenser"],
      ["Turbine trip", "Turbine speed", "Turbine valve", "Reheater"],
    ])
  })

  it("switches the reheater steam and lights its lamp while steam flows", () => {
    show({ reheaterSteam: true, reheaterFlow: 0 })
    expect(text("Reheater steam lamp")).toBe("Off")
    expect(pressed("Reheater")).toEqual([
      ["OFF", "false"],
      ["ON", "true"],
    ])
    fireEvent.click(plate("Reheater").getByRole("button", { name: "OFF" }))
    expect(send).toHaveBeenCalledWith({ type: "switchReheaterSteam", on: false })
    cleanup()
    show({ reheaterSteam: false, reheaterFlow: 12 })
    expect(text("Reheater steam lamp")).toBe("Steam")
  })

  it("reads the LP inlet temperature and the exhaust moisture, yellow from 13 %", () => {
    show({ lowPressureInletTemperature: 262.6, exhaustMoisture: 8.66 })
    expect(text("LP inlet temperature")).toBe("263 °C")
    expect(text("Exhaust moisture")).toBe("8.7 %")
    const scale = plate("Reheater").getByRole("img", { name: "exhaustMoisture scale" })
    expect(scale.querySelector(".band-alarm")?.getAttribute("data-at")).toBe("13")
  })

  it("reads neither without turbine steam", () => {
    show({ lowPressureInletTemperature: null, exhaustMoisture: null })
    expect(text("LP inlet temperature")).toBe("--- °C")
    expect(text("Exhaust moisture")).toBe("--- %")
    expect(plate("Reheater").getByRole("img", { name: "exhaustMoisture scale" }).className).toContain("off")
  })

  it("reads the turbine speed and the turning gear", () => {
    show()
    expect(plate("Turbine speed").getByLabelText("Turbine speed").textContent).toBe("5 rpm")
    expect(text("Turning gear lamp")).toBe("Engaged")
    expect(pressed("Turning gear")).toEqual([
      ["OFF", "false"],
      ["ON", "true"],
    ])
  })

  it("shows the switch of the turning gear on its buttons and what the gear does on its lamp", () => {
    show({ turningGear: true, turningGearEngaged: false, rotorSpeed: 1500.02 })
    expect(text("Turning gear lamp")).toBe("Disengaged")
    expect(pressed("Turning gear")).toEqual([
      ["OFF", "false"],
      ["ON", "true"],
    ])
    expect(plate("Turbine speed").getByLabelText("Turbine speed").textContent).toBe("1500 rpm")
  })

  it.each([
    [0.2, "1 rpm"],
    [0, "0 rpm"],
    [2999.99, "3000 rpm"],
  ])("reads %f rpm as %s, so that 0 means a standing rotor", (rotorSpeed, reads) => {
    show({ rotorSpeed })
    expect(plate("Turbine speed").getByLabelText("Turbine speed").textContent).toBe(reads)
  })

  it("has a lamp for the tripped turbine, TRIP and RESET", () => {
    show()
    expect(text("Turbine trip lamp")).toBe("Tripped")
    for (const label of ["TRIP", "RESET"])
      fireEvent.click(plate("Turbine trip").getByRole("button", { name: label }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "tripTurbine" },
      { type: "resetTurbine" },
    ])
    cleanup()
    show({ turbineTripped: false })
    expect(text("Turbine trip lamp")).toBe("Reset")
  })

  it("picks a speed, without its unit on the buttons", () => {
    show({ turbineTripped: false, turbineSpeedSetting: 1500 })
    expect(plate("Turbine speed").getByRole("group", { name: "Run up to" })).toBeTruthy()
    expect(pressed("Turbine speed")).toEqual([
      ["500", "false"],
      ["1500", "true"],
      ["3000", "false"],
      ["OVERSPEED TEST", "false"],
    ])
    fireEvent.click(plate("Turbine speed").getByRole("button", { name: "3000" }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([{ type: "setTurbineSpeed", speed: 3000 }])
  })

  it("starts the overspeed test, and shows it as picked", () => {
    show({ turbineTripped: false, turbineSpeedSetting: "overspeed" })
    const button = plate("Turbine speed").getByRole("button", { name: "OVERSPEED TEST" })
    expect(button.getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(button)
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "setTurbineSpeed", speed: "overspeed" },
    ])
  })

  it.each([
    [true, null, "NOT RESET"],
    [true, "by hand", "BY HAND"],
    [true, "no cooling water pump", "NO COOLING WATER PUMP"],
    [false, null, "NONE"],
  ] as const)("reads the first cause with tripped %s and %s", (turbineTripped, turbineTripCause, reads) => {
    show({ turbineTripped, turbineTripCause })
    expect(plate("Turbine trip").getByLabelText("First cause").textContent).toBe(reads)
  })

  it("reads the turbine valve with one decimal and the steam flow, without a control", () => {
    show({ turbineValveOpening: 1.08, turbineSteamFlow: 21.5 })
    expect(text("Turbine valve opening")).toBe("1.1 %")
    expect(text("Turbine steam flow")).toBe("22 kg/s")
    expect(plate("Turbine valve").queryByRole("button")).toBeNull()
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
      ["STANDBY", "false"],
      ["ON", "true"],
    ])
  })

  it.each([
    [false, "Off"],
    [true, "Running"],
  ])("keeps the lube oil pump on STANDBY on its button, running %s", (lubeOilPump, reads) => {
    show({ lubeOilSwitch: "standby", lubeOilPump })
    expect(text("Lube oil pump lamp")).toBe(reads)
    expect(pressed("Lube oil pump")).toEqual([
      ["OFF", "false"],
      ["STANDBY", "true"],
      ["ON", "false"],
    ])
  })

  it("shows the switch of the jacking oil pump on its buttons and what the pump does on its lamp", () => {
    show({ jackingOilPump: true, jackingOilPumpRunning: false })
    expect(text("Jacking oil pump lamp")).toBe("Off")
    expect(pressed("Jacking oil pump")).toEqual([
      ["OFF", "false"],
      ["ON", "true"],
    ])
  })

  it("reads stopped pumps", () => {
    show({
      lubeOilPump: false,
      jackingOilPump: false,
      jackingOilPumpRunning: false,
      lubeOilPressure: 0,
      jackingOilPressure: 0,
    })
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
    expect(screen.queryByLabelText("Gland steam lamp")).toBeNull()
    expect(text("Gland steam pressure")).toBe("100 mbar")
    expect(pressed("Gland steam")).toEqual([
      ["SHUT", "false"],
      ["OPEN", "true"],
    ])
    expect(screen.getByRole("img", { name: "glandSteamPressure scale" })).toBeTruthy()
    cleanup()
    show({ glandSteam: false, glandSteamPressure: 0 })
    expect(pressed("Gland steam")).toEqual([
      ["SHUT", "true"],
      ["OPEN", "false"],
    ])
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
      ["Lube oil pump", "STANDBY"],
      ["Lube oil pump", "ON"],
      ["Jacking oil pump", "ON"],
      ["Turning gear", "OFF"],
    ] as const)
      fireEvent.click(plate(name).getByRole("button", { name: label }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchLubeOilPump", position: "off" },
      { type: "switchLubeOilPump", position: "standby" },
      { type: "switchLubeOilPump", position: "on" },
      { type: "switchJackingOilPump", on: true },
      { type: "switchTurningGear", on: false },
    ])
  })
})

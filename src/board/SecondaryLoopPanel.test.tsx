import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = {
  ...createEngine("hot-standby").snapshot(),
  condenserPressure: 25.4,
  condenserTemperature: 21.23,
  coolingWaterPumps: [true, true, true, false],
  coolingWaterFlow: 38.625,
  condensatePumps: [true, false, false],
}

const send = vi.fn()
const show = (changes: Partial<Snapshot> = {}) =>
  render(<Board snapshot={{ ...snapshot, ...changes }} send={send} />)
const text = (name: string) => screen.getByLabelText(name).textContent

describe("secondary loop panel", () => {
  beforeEach(() => {
    window.location.hash = "#secondary"
    send.mockClear()
  })
  afterEach(cleanup)

  it("has a column per vessel", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Secondary loop")
    const columns = [...document.querySelectorAll(".plate-column")].map((column) =>
      [...column.querySelectorAll("section")].map((plate) => plate.getAttribute("aria-label")),
    )
    expect(columns).toEqual([
      ["Condenser", "Vacuum pumps", "Cooling water pumps"],
      ["Hotwell", "Hotwell valves", "Condensate pumps"],
      ["Deaerator", "Feedwater", "Feed pumps"],
    ])
  })

  it("says on the plate of the feed pumps that they tripped", () => {
    show({ feedPumpsTripped: "deaerator level low" })
    expect(text("Feed pump trip lamp")).toBe("Pumps tripped")
  })

  it("starts and stops each feed pump, and reads their flow", () => {
    show({ feedPumps: [true, false], feedPumpFlow: 171.4 })
    expect(text("Feed pump 1 lamp")).toBe("Running")
    expect(text("Feed pump 2 lamp")).toBe("Off")
    expect(text("Feed pump flow")).toBe("171 kg/s")
    expect(text("Feed pump trip lamp")).toBe("No pump trip")
    const plate = within(screen.getByRole("region", { name: "Feed pumps" }))
    const second = within(plate.getByRole("group", { name: "Pump 2" }))
    fireEvent.click(second.getByRole("button", { name: "ON" }))
    fireEvent.click(second.getByRole("button", { name: "OFF" }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchFeedPump", pump: 1, on: true },
      { type: "switchFeedPump", pump: 1, on: false },
    ])
  })

  it("reads the opening of the feedwater valve, without a knob", () => {
    show({ feedwaterValveOpening: 7.7 })
    expect(text("Feedwater valve")).toBe("7.7 %")
    expect(screen.queryByRole("slider")).toBeNull()
  })

  it("reads the deaerator level on a scale with its bands, and the flow through its valve", () => {
    show({ deaeratorLevel: 25, deaeratorFlow: 158.4 })
    expect(text("Deaerator level")).toBe("25.0 %")
    const scale = screen.getByRole("img", { name: "deaeratorLevel scale" })
    expect((scale.querySelector(".needle") as HTMLElement).style.left).toBe("25%")
    expect([...scale.querySelectorAll(".band-alarm")].map((band) => band.getAttribute("data-at"))).toEqual([
      "30",
      "70",
    ])
    expect(text("Deaerator valve flow")).toBe("158 kg/s")
  })

  it("has a switch of three positions for the deaerator valve", () => {
    show({ deaeratorSwitch: "shut" })
    const valve = within(screen.getByRole("group", { name: "Deaerator valve" }))
    expect(valve.getByRole("button", { name: "SHUT" }).getAttribute("aria-pressed")).toBe("true")
    for (const name of ["AUTO", "OPEN", "SHUT"]) fireEvent.click(valve.getByRole("button", { name }))
    expect(send.mock.calls.map(([command]) => command)).toEqual(
      ["auto", "open", "shut"].map((position) => ({ type: "switchDeaeratorValve", position })),
    )
  })

  it("reads the temperature and pressure of the deaerator", () => {
    show({ deaeratorTemperature: 104.96, deaeratorPressure: 1.208 })
    expect(text("Deaerator temperature")).toBe("105.0 °C")
    expect(text("Deaerator pressure")).toBe("1.2 bar")
  })

  it("switches the deaerator heating on and off, with a lamp", () => {
    show({ deaeratorHeating: false })
    expect(text("Deaerator heating lamp")).toBe("Off")
    const heating = within(screen.getByRole("group", { name: "Deaerator heating" }))
    expect(heating.getByRole("button", { name: "OFF" }).getAttribute("aria-pressed")).toBe("true")
    for (const name of ["ON", "OFF"]) fireEvent.click(heating.getByRole("button", { name }))
    expect(send.mock.calls.map(([command]) => command)).toEqual(
      [true, false].map((on) => ({ type: "switchDeaeratorHeating", on })),
    )
  })

  it("reads the condenser pressure on a scale, its temperature and the cooling water flow", () => {
    show()
    expect(text("Condenser pressure")).toBe("25 mbar")
    expect(text("Condenser temperature")).toBe("21.2 °C")
    expect(text("Cooling water flow")).toBe("38.6 m³/s")
    const needle = screen.getByRole("img", { name: "condenserPressure scale" }).querySelector(".needle")
    // Logarithmic from 10 to 1000 mbar
    expect(Number.parseFloat((needle as HTMLElement).style.left)).toBeCloseTo(20.2, 0)
  })

  it("has a lamp and two buttons for each cooling water pump", () => {
    show()
    expect(text("Cooling water pump 1 lamp")).toBe("Running")
    expect(text("Cooling water pump 4 lamp")).toBe("Off")
    const plate = within(screen.getByRole("region", { name: "Cooling water pumps" }))
    const pump = within(plate.getByRole("group", { name: "Pump 4" }))
    fireEvent.click(pump.getByRole("button", { name: "ON" }))
    fireEvent.click(pump.getByRole("button", { name: "OFF" }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchCoolingWaterPump", pump: 3, on: true },
      { type: "switchCoolingWaterPump", pump: 3, on: false },
    ])
  })

  it("has a lamp and a switch of three positions for each vacuum pump", () => {
    show({ vacuumPumps: [true, false, true], vacuumSwitches: ["on", "off", "standby"] })
    const plate = within(screen.getByRole("region", { name: "Vacuum pumps" }))
    expect(text("Vacuum pump 1 lamp")).toBe("Running")
    expect(text("Vacuum pump 2 lamp")).toBe("Off")
    // Started from standby: it runs, and the switch stays where the operator put it
    expect(text("Vacuum pump 3 lamp")).toBe("Running")
    const pressed = [1, 2, 3].map((pump) =>
      within(plate.getByRole("group", { name: `Pump ${pump}` }))
        .getAllByRole("button", { pressed: true })
        .map((button) => button.textContent),
    )
    expect(pressed).toEqual([["ON"], ["OFF"], ["STANDBY"]])
    const pump = within(plate.getByRole("group", { name: "Pump 2" }))
    for (const name of ["OFF", "STANDBY", "ON"]) fireEvent.click(pump.getByRole("button", { name }))
    expect(send.mock.calls.map(([command]) => command)).toEqual(
      ["off", "standby", "on"].map((position) => ({ type: "switchVacuumPump", pump: 1, position })),
    )
  })

  it("reads whole mbar, with the needle at the end of the gauge at the atmosphere", () => {
    show({ condenserPressure: 1013.25 })
    expect(text("Condenser pressure")).toBe("1013 mbar")
    const needle = screen.getByRole("img", { name: "condenserPressure scale" }).querySelector(".needle")
    expect((needle as HTMLElement).style.left).toBe("100%")
  })

  it("has a scale that is yellow from 135 mbar and red from 169 mbar", () => {
    show()
    const scale = screen.getByRole("img", { name: "condenserPressure scale" })
    expect(
      [...scale.querySelectorAll("[data-level]")].map((band) => [
        band.getAttribute("data-level"),
        band.getAttribute("data-at"),
      ]),
    ).toEqual([
      ["alarm", "135"],
      ["scram", "169"],
    ])
  })

  it("lights the lamp of the condenser shut-off", () => {
    show()
    expect(text("Condenser shut-off lamp")).toBe("Bypass available")
    cleanup()
    show({ condenserShutOff: true })
    expect(text("Condenser shut-off lamp")).toBe("Bypass shut off")
  })

  it("reads the hotwell level and the storage tank, each on a scale", () => {
    show({ hotwellLevel: 43.27, tankContent: 850.4 })
    expect(text("Hotwell level")).toBe("43.3 %")
    expect(text("Storage tank")).toBe("850 m³")
    const needle = (name: string) =>
      (screen.getByRole("img", { name }).querySelector(".needle") as HTMLElement).style.left
    expect(Number.parseFloat(needle("hotwellLevel scale"))).toBeCloseTo(43.27, 2)
    expect(Number.parseFloat(needle("storageTank scale"))).toBeCloseTo(50, 0)
  })

  it("has a hotwell scale that is yellow below 30 % and above 70 %, and a tank scale yellow below 53 %", () => {
    show()
    const zones = (name: string) =>
      [...screen.getByRole("img", { name }).querySelectorAll("[data-level]")].map((band) =>
        ["data-level", "data-side", "data-at"].map((key) => band.getAttribute(key)),
      )
    expect(zones("hotwellLevel scale")).toEqual([
      ["alarm", "below", "30"],
      ["alarm", "above", "70"],
    ])
    expect(zones("storageTank scale")).toEqual([["alarm", "below", "901"]])
  })

  it("has a lamp and two buttons for each condensate pump", () => {
    show()
    expect(text("Condensate pump 1 lamp")).toBe("Running")
    expect(text("Condensate pump 2 lamp")).toBe("Off")
    const plate = within(screen.getByRole("region", { name: "Condensate pumps" }))
    expect(plate.getAllByRole("group")).toHaveLength(3)
    const pump = within(plate.getByRole("group", { name: "Pump 2" }))
    fireEvent.click(pump.getByRole("button", { name: "ON" }))
    fireEvent.click(pump.getByRole("button", { name: "OFF" }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchCondensatePump", pump: 1, on: true },
      { type: "switchCondensatePump", pump: 1, on: false },
    ])
  })

  it("has a flow and a switch of three positions for makeup and reject", () => {
    show({ makeupFlow: 123.4, rejectFlow: 0, makeupSwitch: "open", rejectSwitch: "auto" })
    expect(text("Makeup flow")).toBe("123 kg/s")
    expect(text("Reject flow")).toBe("0 kg/s")
    const plate = screen.getByRole("region", { name: "Hotwell valves" })
    for (const [name, chosen] of [
      ["Makeup", "OPEN"],
      ["Reject", "AUTO"],
    ] as const) {
      const row = within(within(plate).getByRole("group", { name }))
      expect(row.getAllByRole("button", { pressed: true }).map((button) => button.textContent)).toEqual([
        chosen,
      ])
      for (const position of ["AUTO", "OPEN", "SHUT"])
        fireEvent.click(row.getByRole("button", { name: position }))
    }
    expect(send.mock.calls.map(([command]) => command)).toEqual(
      ["makeup", "reject"].flatMap((valve) =>
        ["auto", "open", "shut"].map((position) => ({ type: "switchHotwellValve", valve, position })),
      ),
    )
  })

  it("reads the heating from outside in whole MW, without a minus before 0", () => {
    show({ feedwaterHeating: 70.6 })
    expect(text("Outside heating")).toBe("71 MW")
    cleanup()
    show({ feedwaterHeating: -0.04 })
    expect(text("Outside heating")).toBe("0 MW")
  })

  it.each([
    ["extraction", "Extraction"],
    ["outside", "Outside"],
    ["none", "None"],
  ] as const)("reads the heaters and that the deaerator is heated by %s", (source, shown) => {
    show({ lowPressureHeaterTemperature: 125.6, feedwaterTemperature: 200.7, deaeratorHeatingSource: source })
    expect(text("LP heater outlet")).toBe("126 °C")
    expect(text("Feedwater temperature")).toBe("201 °C")
    expect(text("Deaerator heated by")).toBe(shown)
  })

  it.each([
    ["cooling water", "Shut off, condenser not cooled"],
    ["vacuum", "Shut off, no vacuum"],
  ] as const)("names the condenser on the bypass lamp, before the cold coolant: %s", (cause, lamp) => {
    window.location.hash = "#steam-generation"
    show({ bypassMaxOpening: 0, condenserShutOff: true, condenserShutOffCause: cause })
    expect(text("Bypass shut-off lamp")).toBe(lamp)
  })
})

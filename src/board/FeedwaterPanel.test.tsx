import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = {
  ...createEngine("power-10").snapshot(),
  deaeratorLevel: 49.96,
  feedPumps: [true, false],
  feedPumpFlow: 171.4,
  tankContent: 1234.4,
  startUpFeedPump: false,
  startUpFeedSetting: 5.3,
  feedwaterValveOpening: 7.7,
  steamGeneratorLevel: 41.26,
  programmedLevel: 38.5,
  feedwaterTemperature: 121.6,
  feedwaterFlow: 176.7,
  steamFlow: 180.2,
}

const send = vi.fn()
const show = (changes: Partial<Snapshot> = {}) =>
  render(<Board snapshot={{ ...snapshot, ...changes }} send={send} />)
const plate = (name: string) => within(screen.getByRole("region", { name }))
const text = (name: string) => screen.getByLabelText(name).textContent
const sent = () => send.mock.calls.map(([command]) => command)

describe("feedwater panel", () => {
  beforeEach(() => {
    window.location.hash = "#feedwater"
    send.mockClear()
  })
  afterEach(cleanup)

  it("has a column for the feed pumps, the start-up feed pump and the steam generators", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Feedwater")
    const columns = [...document.querySelectorAll(".plate-column")].map((column) =>
      [...column.querySelectorAll("section")].map((section) => section.getAttribute("aria-label")),
    )
    expect(columns).toEqual([["Feed pumps"], ["Start-up feed pump"], ["Steam generators", "Feedwater valve"]])
    for (const [name, value] of [
      ["Deaerator level", "50.0 %"],
      ["Feed pump flow", "171 kg/s"],
      ["Storage tank", "1234 m³"],
      ["Flow set", "5.3 kg/s"],
      ["Steam generator level", "41.3 %"],
      ["Programmed level", "38.5 %"],
      ["Feedwater temperature", "122 °C"],
      ["Feedwater flow", "177 kg/s"],
      ["Steam flow", "180 kg/s"],
      ["Valve opening", "7.7 %"],
    ] as const)
      expect(text(name)).toBe(value)
  })

  it("marks the programmed level on the scale of the level", () => {
    show()
    const scale = screen.getByRole("img", { name: "steamGeneratorLevel scale" })
    expect(scale.querySelector(".mark")?.getAttribute("data-at")).toBe("38.5")
  })

  it("starts and stops each feed pump", () => {
    show()
    expect(text("Feed pump 1 lamp")).toBe("Running")
    expect(text("Feed pump 2 lamp")).toBe("Off")
    const second = plate("Feed pumps").getByRole("group", { name: "Pump 2" })
    fireEvent.click(within(second).getByRole("button", { name: "ON" }))
    fireEvent.click(within(second).getByRole("button", { name: "OFF" }))
    expect(sent()).toEqual([
      { type: "switchFeedPump", pump: 1, on: true },
      { type: "switchFeedPump", pump: 1, on: false },
    ])
  })

  it("switches the start-up feed pump", () => {
    show()
    const column = plate("Start-up feed pump")
    expect(text("Start-up feed pump lamp")).toBe("Off")
    fireEvent.click(column.getByRole("button", { name: "ON" }))
    fireEvent.click(column.getByRole("button", { name: "OFF" }))
    expect(sent()).toEqual([
      { type: "switchStartUpFeedPump", on: true },
      { type: "switchStartUpFeedPump", on: false },
    ])
  })

  it("turns the flow from 0 to 30 kg/s in steps of 0.1", () => {
    show()
    const knob = screen.getByRole("slider", { name: "Start-up flow knob" })
    expect(knob.getAttribute("aria-valuemin")).toBe("0")
    expect(knob.getAttribute("aria-valuemax")).toBe("30")
    fireEvent.keyDown(knob, { key: "ArrowRight" })
    fireEvent.keyUp(knob, { key: "ArrowRight" })
    expect(sent()).toEqual([
      { type: "setStartUpFeedFlow", flow: 5.4, held: true },
      { type: "releaseStartUpFeedKnob" },
    ])
  })

  it("turns the feedwater valve from 0 to 100 % in steps of 0.1", () => {
    show()
    const valve = plate("Feedwater valve")
    const knob = valve.getByRole("slider", { name: "Feedwater valve knob" })
    expect(knob.getAttribute("aria-valuemin")).toBe("0")
    expect(knob.getAttribute("aria-valuemax")).toBe("100")
    expect(valve.queryByRole("button")).toBeNull()
    fireEvent.keyDown(knob, { key: "ArrowRight" })
    fireEvent.keyUp(knob, { key: "ArrowRight" })
    expect(sent()).toEqual([
      { type: "setFeedwaterValveOpening", percent: 7.8, held: true },
      { type: "releaseFeedwaterKnob" },
    ])
  })
})

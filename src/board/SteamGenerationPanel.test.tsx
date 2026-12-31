import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = {
  ...createEngine("hot-standby").snapshot(),
  steamGeneratorHeat: 30.4,
  bypassLimit: 39.8,
  bypassRoom: 9.4,
  bypassHeatZones: [{ gauge: "bypassHeat", level: "alarm", side: "above", at: 31.8 }],
  steamPressure: 76.31,
  bypassOpening: 76.4,
  bypassSetpoint: 76.3,
  steamFlow: 580.2,
  feedwaterFlow: 579.6,
  feedwaterTemperature: 169.6,
  steamGeneratorLevel: 41.26,
}

const send = vi.fn()
const show = (changes: Partial<Snapshot> = {}) =>
  render(<Board snapshot={{ ...snapshot, ...changes }} send={send} />)
const button = (name: string) => screen.getByRole("button", { name })
// The steam relief valve has buttons of the same names
const bypassButton = (name: string) =>
  within(screen.getByRole("region", { name: "Bypass valve" })).getByRole("button", { name })
const knob = () => within(screen.getByRole("region", { name: "Bypass valve" })).getByRole("slider")
const text = (name: string) => screen.getByLabelText(name).textContent

describe("steam generation panel", () => {
  beforeEach(() => {
    window.location.hash = "#steam-generation"
    send.mockClear()
  })
  afterEach(cleanup)

  it("has four columns, from the steam to the steam relief valve", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Steam generation")
    const columns = [...document.querySelectorAll(".plate-column")].map((column) =>
      [...column.querySelectorAll("section")].map((plate) => plate.getAttribute("aria-label")),
    )
    expect(columns).toEqual([
      ["Steam", "Steam generators"],
      ["Feedwater valve", "Start-up feed pump"],
      ["Bypass valve", "Room on the bypass"],
      ["Steam relief valve"],
    ])
    expect(text("Heat to steam generators")).toBe("30.4 %")
    expect(text("Bypass limit")).toBe("39.8 %")
    expect(text("Room left")).toBe("9.4 %")
    expect(text("Steam pressure")).toBe("76.3 bar")
    expect(text("Steam flow")).toBe("580 kg/s")
    expect(text("Feedwater flow")).toBe("580 kg/s")
    expect(text("Feedwater temperature")).toBe("170 °C")
    const valve = within(screen.getByRole("region", { name: "Bypass valve" }))
    expect(valve.getByLabelText("Bypass opening").textContent).toBe("76 %")
    expect(valve.getByRole("img", { name: "bypassOpening scale" })).toBeTruthy()
  })

  it("has the steam generator level on its scale with the warning zones and the programmed level", () => {
    show({ programmedLevel: 38.5 })
    const plate = within(screen.getByRole("region", { name: "Steam generators" }))
    expect(plate.getByLabelText("Steam generator level").textContent).toBe("41.3 %")
    expect(plate.getByLabelText("Programmed level").textContent).toBe("38.5 %")
    const scale = plate.getByRole("img", { name: "steamGeneratorLevel scale" })
    expect([...scale.querySelectorAll("[data-at]")].map((band) => band.getAttribute("data-at"))).toEqual([
      "25",
      "60",
      "11.5",
      "69",
      "38.5",
    ])
    expect(scale.querySelector(".mark")?.getAttribute("data-at")).toBe("38.5")
  })

  it.each([
    [true, 100, "Isolation valves open", true],
    [true, 40, "Isolation valves opening", false],
    [false, 40, "Isolation valves shutting", false],
    [false, 0, "Isolation valves shut", false],
  ])("has the isolation valves in the steam plate: switched %s at %i %", (open, percent, words, lit) => {
    show({ isolationValves: open, isolationValveOpening: percent })
    const plate = within(screen.getByRole("region", { name: "Steam" }))
    const lamp = plate.getByRole("status", { name: "Isolation valves lamp" })
    expect(lamp.textContent).toBe(words)
    expect(lamp.classList.contains("lit")).toBe(lit)
    const group = within(plate.getByRole("group", { name: "Isolation valves" }))
    const pressed = (name: string) => group.getByRole("button", { name }).getAttribute("aria-pressed")
    expect([pressed("OPEN"), pressed("SHUT")]).toEqual([String(open), String(!open)])
  })

  it("switches the isolation valves", () => {
    show()
    const group = within(screen.getByRole("group", { name: "Isolation valves" }))
    fireEvent.click(group.getByRole("button", { name: "SHUT" }))
    fireEvent.click(group.getByRole("button", { name: "OPEN" }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchIsolationValves", open: false },
      { type: "switchIsolationValves", open: true },
    ])
  })

  it("switches the start-up feed pump, without the storage tank it draws from", () => {
    show({ startUpFeedPump: false })
    const plate = within(screen.getByRole("region", { name: "Start-up feed pump" }))
    expect(text("Start-up feed pump lamp")).toBe("Off")
    fireEvent.click(plate.getByRole("button", { name: "ON" }))
    fireEvent.click(plate.getByRole("button", { name: "OFF" }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "switchStartUpFeedPump", position: "on" },
      { type: "switchStartUpFeedPump", position: "off" },
    ])
    expect(screen.queryByLabelText("Storage tank")).toBeNull()
  })

  it("turns the start-up flow from 0 to 60 kg/s in steps of 0.1", () => {
    show({ startUpFeedMode: "manual", startUpFeedSetting: 5.3 })
    expect(text("Flow set")).toBe("5.3 kg/s")
    const flow = screen.getByRole("slider", { name: "Start-up flow knob" })
    expect(flow.getAttribute("aria-valuemin")).toBe("0")
    expect(flow.getAttribute("aria-valuemax")).toBe("60")
    fireEvent.keyDown(flow, { key: "ArrowRight" })
    fireEvent.keyUp(flow, { key: "ArrowRight" })
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "setStartUpFeedFlow", flow: 5.4, held: true },
      { type: "releaseStartUpFeedKnob" },
    ])
  })

  it("has the start-up flow in automatic with a line above its knob", () => {
    show({ startUpFeedSwitch: "on" })
    const plate = within(screen.getByRole("region", { name: "Start-up feed pump" }))
    expect(plate.getByRole("button", { name: "Automatic" }).getAttribute("aria-pressed")).toBe("true")
    expect(plate.getByText("Level control holds the programmed level")).toBeTruthy()
    expect(plate.getByRole("slider", { name: "Start-up flow knob" })).toBeTruthy()
    fireEvent.click(plate.getByRole("button", { name: "Manual" }))
    fireEvent.click(plate.getByRole("button", { name: "Automatic" }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "setStartUpFeedMode", mode: "manual" },
      { type: "setStartUpFeedMode", mode: "automatic" },
    ])
  })

  it.each([
    ["standby", "automatic", "Automatic"],
    ["standby", "manual", "Manual"],
    ["on", "automatic", "Automatic"],
    ["on", "manual", "Manual"],
  ] as const)("lights the button of the mode with the pump on %s in %s", (position, mode, label) => {
    show({ startUpFeedSwitch: position, startUpFeedMode: mode, startUpFeedPump: position === "on" })
    const flow = within(screen.getByRole("group", { name: "Flow" }))
    const lit = flow.getAllByRole("button").filter((b) => b.getAttribute("aria-pressed") === "true")
    expect(lit.map((b) => b.textContent)).toEqual([label])
  })

  it.each(["automatic", "manual"] as const)("lights neither button with the pump OFF, in %s", (mode) => {
    show({ startUpFeedSwitch: "off", startUpFeedMode: mode, startUpFeedPump: false })
    const plate = within(screen.getByRole("region", { name: "Start-up feed pump" }))
    for (const name of ["Automatic", "Manual"])
      expect(plate.getByRole("button", { name }).getAttribute("aria-pressed")).toBe("false")
    expect(plate.queryByText(/Level control/)).toBeNull()
    expect(plate.getByRole("slider", { name: "Start-up flow knob" })).toBeTruthy()
  })

  it.each([
    ["Start-up flow knob", { type: "setStartUpFeedFlow", flow: 0, held: true }],
    ["Feedwater valve knob", { type: "setFeedwaterValveOpening", percent: 0, held: true }],
    ["Relief opening knob", { type: "setSteamReliefOpening", percent: 0, held: true }],
  ])("sends from the %s in automatic also at its stop, so that the refusal shows", (name, command) => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] })
    show({ startUpFeedSetting: 0, feedwaterValveOpening: 0, steamReliefValveOpening: 0 })
    const slider = screen.getByRole("slider", { name })
    fireEvent.keyDown(slider, { key: "ArrowLeft" })
    act(() => vi.advanceTimersByTime(300))
    fireEvent.keyUp(slider, { key: "ArrowLeft" })
    vi.useRealTimers()
    expect(send.mock.calls[0]?.[0]).toEqual(command)
    expect(send.mock.calls.length).toBeGreaterThan(2)
  })

  it("has the feedwater valve in automatic with a line above its knob", () => {
    show()
    const valve = within(screen.getByRole("region", { name: "Feedwater valve" }))
    expect(valve.getByRole("button", { name: "Automatic" }).getAttribute("aria-pressed")).toBe("true")
    expect(valve.getByText("Level control holds the programmed level")).toBeTruthy()
    expect(valve.getByRole("slider", { name: "Feedwater valve knob" })).toBeTruthy()
    fireEvent.click(valve.getByRole("button", { name: "Manual" }))
    fireEvent.click(valve.getByRole("button", { name: "Automatic" }))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "setFeedwaterValveMode", mode: "manual" },
      { type: "setFeedwaterValveMode", mode: "automatic" },
    ])
  })

  it("turns the feedwater valve from 0 to 100 % in steps of 0.1 in manual", () => {
    show({ feedwaterValveMode: "manual", feedwaterValveOpening: 7.7 })
    const valve = within(screen.getByRole("region", { name: "Feedwater valve" }))
    expect(valve.getByLabelText("Valve opening").textContent).toBe("7.7 %")
    const opening = valve.getByRole("slider", { name: "Feedwater valve knob" })
    expect(opening.getAttribute("aria-valuemin")).toBe("0")
    expect(opening.getAttribute("aria-valuemax")).toBe("100")
    expect(valve.queryByText(/Level control/)).toBeNull()
    fireEvent.keyDown(opening, { key: "ArrowRight" })
    fireEvent.keyUp(opening, { key: "ArrowRight" })
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "setFeedwaterValveOpening", percent: 7.8, held: true },
      { type: "releaseFeedwaterKnob" },
    ])
  })

  it("has a lamp for the steam relief valve and one for the safety valves", () => {
    show()
    expect(text("Steam relief valve lamp")).toBe("Steam relief valve shut")
    expect(text("Steam safety valve lamp")).toBe("Steam safety valve shut")
    cleanup()
    show({ steamReliefValveOpening: 12, steamSafetyValvesOpen: 1 })
    expect(text("Steam relief valve lamp")).toBe("Steam relief valve open")
    expect(text("Steam safety valve lamp")).toBe("1 of 5 steam safety valves open")
    cleanup()
    show({ steamSafetyValvesOpen: 3 })
    expect(text("Steam safety valve lamp")).toBe("3 of 5 steam safety valves open")
  })

  it("shows the heat to the steam generators against the bypass limit", () => {
    show()
    const scale = screen.getByRole("img", { name: "bypassHeat scale" })
    const bands = [...scale.querySelectorAll("[data-at]")]
    expect(bands.map((band) => [band.className, band.getAttribute("data-at")])).toEqual([
      ["band-alarm", "31.8"],
      ["band-scram", "39.8"],
    ])
  })

  it("shows the opening pressures on the steam pressure scale", () => {
    show()
    const scale = screen.getByRole("img", { name: "steamPressure scale" })
    const bands = [...scale.querySelectorAll("[data-at]")]
    expect(bands.map((band) => [band.className, band.getAttribute("data-at")])).toEqual([
      ["band-alarm", "78.6"],
      ["band-scram", "82.7"],
    ])
  })

  it("marks the bypass limit at this pressure on the scale of the heat", () => {
    show()
    const scale = screen.getByRole("img", { name: "bypassHeat scale" })
    const bands = [...scale.querySelectorAll("[data-at]")]
    expect(bands.map((band) => [band.className, band.getAttribute("data-at")])).toEqual([
      ["band-alarm", "31.8"],
      ["band-scram", "39.8"],
    ])
  })

  it("has the switch with the mode lit and the setpoint on its knob", () => {
    show()
    expect(bypassButton("Automatic").getAttribute("aria-pressed")).toBe("true")
    expect(bypassButton("Manual").getAttribute("aria-pressed")).toBe("false")
    expect(text("Pressure setpoint")).toBe("76.3 bar")
    expect(text("Opening by hand")).toBe("—")
    expect(screen.getByRole("slider", { name: "Pressure setpoint knob" })).toBe(knob())
    expect(knob().getAttribute("aria-valuemin")).toBe("5")
    expect(knob().getAttribute("aria-valuemax")).toBe("76.3")
    expect(knob().getAttribute("aria-valuenow")).toBe("76.3")
    expect(knob().getAttribute("aria-valuetext")).toBe("76.3 bar")
  })

  it("has the opening on the knob in manual, apart from the opening the valve has", () => {
    show({ bypassMode: "manual", bypassDemand: 40 })
    expect(bypassButton("Manual").getAttribute("aria-pressed")).toBe("true")
    expect(text("Opening by hand")).toBe("40 %")
    expect(text("Bypass opening")).toBe("76 %")
    expect(screen.getByRole("slider", { name: "Opening knob" })).toBe(knob())
    expect(knob().getAttribute("aria-valuemax")).toBe("100")
    expect(knob().getAttribute("aria-valuetext")).toBe("40 %")
  })

  it("sends the mode from the switch", () => {
    show()
    fireEvent.click(bypassButton("Manual"))
    fireEvent.click(bypassButton("Automatic"))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "setBypassMode", mode: "manual" },
      { type: "setBypassMode", mode: "automatic" },
    ])
  })

  it.each([
    [{}, "ArrowLeft", { type: "setBypassSetpoint", held: true }],
    [
      { bypassMode: "manual", bypassDemand: 40 } as const,
      "ArrowRight",
      { type: "setBypassOpening", held: true },
    ],
  ])("sends what the knob turns and its release, without leaving the page", (changes, key, sent) => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] })
    show(changes)
    fireEvent.keyDown(knob(), { key })
    act(() => vi.advanceTimersByTime(2000))
    fireEvent.keyUp(knob(), { key })
    vi.useRealTimers()
    expect(window.location.hash).toBe("#steam-generation")
    expect(send.mock.calls[0]?.[0]).toMatchObject(sent)
    expect(send.mock.lastCall?.[0]).toEqual({ type: "releaseBypassKnob" })
  })
})

describe("bypass shut-off and override on the panel", () => {
  beforeEach(() => {
    window.location.hash = "#steam-generation"
    send.mockClear()
  })
  afterEach(cleanup)

  it("has the override in the bypass valve plate, lit while on", () => {
    show()
    expect(button("Low temperature override").getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(button("Low temperature override"))
    expect(send).toHaveBeenLastCalledWith({ type: "switchBypassOverride", on: true })
    cleanup()
    show({ bypassOverride: true })
    expect(button("Low temperature override").getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(button("Low temperature override"))
    expect(send).toHaveBeenLastCalledWith({ type: "switchBypassOverride", on: false })
  })

  it.each([
    [100, "Not shut off"],
    [25, "Limited to 25 %"],
    [0, "Shut off, coolant cold"],
  ])("says at the valve what the most of %i %% means", (bypassMaxOpening, said) => {
    show({ bypassMaxOpening })
    expect(text("Bypass shut-off lamp")).toBe(said)
  })

  it.each([
    [25, "25"],
    [0, "100"],
  ])("turns the opening knob up to the limit, and as ever when shut off: %i %%", (bypassMaxOpening, max) => {
    show({ bypassMode: "manual", bypassDemand: 0, bypassMaxOpening })
    expect(knob().getAttribute("aria-valuemax")).toBe(max)
  })

  it.each([
    [-0.02, "0.0 %"],
    [-7.44, "-7.4 %"],
  ])("writes a room of %f %% as %s", (bypassRoom, written) => {
    show({ bypassRoom })
    expect(text("Room left")).toBe(written)
  })

  it.each([
    [-0.02, "0.0 %"],
    [-0.61, "-0.6 %"],
  ])("writes a heat to the steam generators of %f %% as %s", (steamGeneratorHeat, written) => {
    show({ steamGeneratorHeat })
    expect(text("Heat to steam generators")).toBe(written)
  })
})

describe("steam relief valve plate", () => {
  beforeEach(() => {
    window.location.hash = "#steam-generation"
    send.mockClear()
  })
  afterEach(cleanup)

  const plate = () => within(screen.getByRole("region", { name: "Steam relief valve" }))

  it("is at the top of the fourth column, with the opening and its scale", () => {
    show({ steamReliefValveOpening: 12.4 })
    const column = document.querySelectorAll(".plate-column")[3]
    expect(column?.querySelector("section")?.getAttribute("aria-label")).toBe("Steam relief valve")
    expect(plate().getByLabelText("Steam relief opening").textContent).toBe("12 %")
    expect(plate().getByRole("img", { name: "steamReliefOpening scale" })).toBeTruthy()
  })

  it("says in automatic where it opens, above its knob", () => {
    show()
    expect(plate().getByRole("button", { name: "Automatic" }).getAttribute("aria-pressed")).toBe("true")
    expect(plate().getByText("Opens by itself from 78.6 bar")).toBeTruthy()
    expect(plate().getByRole("slider", { name: "Relief opening knob" })).toBeTruthy()
    fireEvent.click(plate().getByRole("button", { name: "Manual" }))
    expect(send).toHaveBeenCalledWith({ type: "setSteamReliefMode", mode: "manual" })
  })

  it("has a knob for the opening in manual, which a key press turns one step", () => {
    show({ steamReliefValveMode: "manual", steamReliefValveOpening: 40 })
    expect(plate().getByRole("button", { name: "Manual" }).getAttribute("aria-pressed")).toBe("true")
    expect(plate().queryByText(/Opens by itself/)).toBeNull()
    const slider = plate().getByRole("slider", { name: "Relief opening knob" })
    expect(slider.getAttribute("aria-valuemax")).toBe("100")
    fireEvent.keyDown(slider, { key: "ArrowUp" })
    fireEvent.keyUp(slider, { key: "ArrowUp" })
    expect(send.mock.calls).toEqual([
      [{ type: "setSteamReliefOpening", percent: 41, held: true }],
      [{ type: "releaseSteamReliefKnob" }],
    ])
  })

  it.each([
    ["pressure", "automatic"],
    ["temperature", "automatic"],
    ["pressure", "manual"],
  ] as const)("shows both columns of the bypass plate on %s in %s", (bypassSignal, bypassMode) => {
    show({
      bypassSignal,
      bypassMode,
      bypassDemand: bypassMode === "manual" ? 40 : null,
      coolantAverage: 299.2,
      referenceTemperature: 291.7,
    })
    expect(bypassButton("PRESSURE").getAttribute("aria-pressed")).toBe(String(bypassSignal === "pressure"))
    expect(bypassButton("TEMPERATURE").getAttribute("aria-pressed")).toBe(
      String(bypassSignal === "temperature"),
    )
    expect(text("Pressure setpoint")).toBe("76.3 bar")
    expect(text("Reference temperature")).toBe("291.7 °C")
    expect(text("Difference")).toBe("+7.5 K")
    expect(screen.getByRole("img", { name: "temperatureDifference scale" })).toBeTruthy()
  })

  it("sends the selector of the bypass", () => {
    show()
    fireEvent.click(bypassButton("TEMPERATURE"))
    fireEvent.click(bypassButton("PRESSURE"))
    expect(send.mock.calls.map(([command]) => command)).toEqual([
      { type: "setBypassSignal", signal: "temperature" },
      { type: "setBypassSignal", signal: "pressure" },
    ])
  })
})

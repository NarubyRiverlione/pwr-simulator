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
const knob = () => screen.getByRole("slider")
const text = (name: string) => screen.getByLabelText(name).textContent

describe("secondary loop panel", () => {
  beforeEach(() => {
    window.location.hash = "#secondary"
    send.mockClear()
  })
  afterEach(cleanup)

  it("has steam and feedwater in the first column, the bypass valve and its room in the second", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Secondary loop")
    const plates = screen.getAllByRole("region").map((plate) => plate.getAttribute("aria-label"))
    expect(plates.slice(0, 4)).toEqual(["Steam", "Feedwater", "Bypass valve", "Room on the bypass"])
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

  it("has the steam generator level with its scale and warning zones on the plate Feedwater", () => {
    show()
    const plate = within(screen.getByRole("region", { name: "Feedwater" }))
    expect(plate.getByLabelText("Steam generator level").textContent).toBe("41.3 %")
    const scale = plate.getByRole("img", { name: "steamGeneratorLevel scale" })
    expect([...scale.querySelectorAll("[data-at]")].map((band) => band.getAttribute("data-at"))).toEqual([
      "25",
      "60",
      "11.5",
    ])
  })

  it("has no feedwater pumps, which are on the page Feedwater", () => {
    show()
    expect(screen.queryByText(/feedwater pumps/i)).toBeNull()
  })

  it.each([
    ["region", "Turbine speed"],
    ["region", "Turbine valve"],
  ])("has a placeholder without controls: %s %s", (role, name) => {
    show()
    const placeholder = screen.getByRole(role, { name })
    expect(placeholder.textContent).toContain("Not installed yet")
    expect(within(placeholder).queryByRole("button")).toBeNull()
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
    expect(window.location.hash).toBe("#secondary")
    expect(send.mock.calls[0]?.[0]).toMatchObject(sent)
    expect(send.mock.lastCall?.[0]).toEqual({ type: "releaseBypassKnob" })
  })
})

describe("bypass shut-off and override on the panel", () => {
  beforeEach(() => {
    window.location.hash = "#secondary"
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
    window.location.hash = "#secondary"
    send.mockClear()
  })
  afterEach(cleanup)

  const plate = () => within(screen.getByRole("region", { name: "Steam relief valve" }))

  it("is at the top of the third column, with the opening and its scale", () => {
    show({ steamReliefValveOpening: 12.4 })
    const plates = screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))
    expect(plates.slice(4, 7)).toEqual(["Steam relief valve", "Turbine speed", "Turbine valve"])
    expect(plate().getByLabelText("Steam relief opening").textContent).toBe("12 %")
    expect(plate().getByRole("img", { name: "steamReliefOpening scale" })).toBeTruthy()
  })

  it("says in automatic where it opens, without a knob", () => {
    show()
    expect(plate().getByRole("button", { name: "Automatic" }).getAttribute("aria-pressed")).toBe("true")
    expect(plate().getByText("Opens by itself from 78.6 bar")).toBeTruthy()
    expect(plate().queryByRole("slider")).toBeNull()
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
})

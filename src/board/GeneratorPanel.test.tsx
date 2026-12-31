import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = createEngine("power-10").snapshot()

const send = vi.fn()
const show = (changes: Partial<Snapshot> = {}) =>
  render(<Board snapshot={{ ...snapshot, ...changes }} send={send} />)
const plate = (name: string) => within(screen.getByRole("region", { name }))
const text = (name: string) => screen.getByRole("status", { name }).textContent
const leds = (selector: string) => [
  ...screen.getByRole("img", { name: "Synchroscope" }).querySelectorAll(selector),
]
const place = (led: Element) => led.getAttribute("transform")
const commands = () => send.mock.calls.map(([command]) => command)

describe("generator page", () => {
  beforeEach(() => {
    window.location.hash = "#generator"
    send.mockClear()
  })
  afterEach(cleanup)

  it("has the plates of synchronising, the breaker, the reference temperature and the turbine load", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Generator")
    expect(
      [...document.querySelectorAll("main section")].map((section) => section.getAttribute("aria-label")),
    ).toEqual(["Synchroscope", "Speed trim", "Generator breaker", "Reference temperature", "Turbine load"])
  })

  it("shows the breaker open, with no output", () => {
    show()
    expect(text("Generator breaker lamp")).toBe("Open")
    expect(text("Electrical output")).toBe("0 MWe")
  })

  it("has a ring of 24 LEDs on the synchroscope, green at 12 o'clock and red elsewhere", () => {
    show()
    expect(leds(".led")).toHaveLength(24)
    expect(leds(".red")).toHaveLength(23)
    expect(leds(".green").map(place)).toEqual(["rotate(0)"])
  })

  it.each([
    [0, 0],
    [0.02, 0],
    [0.022, 15],
    [0.25, 90],
    [0.5, 180],
    [0.978, 345],
    [0.98, 0],
    [0.999, 0],
  ])("lights only the LED nearest to a phase of %f, at %i degrees", (synchroscopePhase, degrees) => {
    show({ synchroscopePhase })
    expect(leds(".lit").map(place)).toEqual([`rotate(${degrees})`])
  })

  it("keeps the green LED lit on the grid", () => {
    show({ synchroscopePhase: 0, breakerClosed: true })
    expect(leds(".green.lit")).toHaveLength(1)
  })

  it("shows the turbine speed and the slip beside the synchroscope", () => {
    show({ rotorSpeed: 3002, slip: 2 })
    expect(text("Turbine speed")).toBe("3002 rpm")
    expect(text("Slip")).toBe("+2.0 rpm")
    cleanup()
    show({ slip: -0.01, breakerClosed: true })
    expect(text("Slip")).toBe("0.0 rpm")
  })

  it.each([
    [{}, "Breaker open"],
    [{ closeWaiting: true }, "Armed: waiting for 12 o'clock"],
    [{ breakerClosed: true }, "On the grid"],
    [
      { synchronisingRefusal: "Breaker close cancelled: turbine tripped" },
      "Breaker close cancelled: turbine tripped",
    ],
  ])("shows the state of the synchronising %o", (changes, state) => {
    show(changes)
    expect(text("Synchronising")).toBe(state)
  })

  it("sends LOWER and RAISE, and shows ARM pressed while it waits", () => {
    show({ closeWaiting: true })
    for (const name of ["LOWER", "RAISE"]) fireEvent.click(plate("Speed trim").getByRole("button", { name }))
    expect(commands()).toEqual([
      { type: "trimSpeed", by: -1 },
      { type: "trimSpeed", by: 1 },
    ])
    expect(plate("Generator breaker").getByRole("button", { name: "ARM" }).getAttribute("aria-pressed")).toBe(
      "true",
    )
  })

  it("shows the breaker closed, with the output, the load and the setpoint", () => {
    show({
      breakerClosed: true,
      electricalOutput: 865.9,
      turbineLoad: 42.04,
      loadSetpoint: 60,
      loadRate: 3,
    })
    expect(text("Generator breaker lamp")).toBe("Closed")
    expect(text("Electrical output")).toBe("866 MWe")
    expect(text("Turbine load")).toBe("42.0 %")
    expect(text("Load setpoint")).toBe("60 %")
    expect(plate("Turbine load").getByRole("button", { name: "3" }).getAttribute("aria-pressed")).toBe("true")
  })

  it("sends ARM, OPEN, the rate and HOLD LOAD", () => {
    show()
    for (const name of ["ARM", "OPEN"])
      fireEvent.click(plate("Generator breaker").getByRole("button", { name }))
    for (const name of ["1", "3", "5", "HOLD LOAD"])
      fireEvent.click(plate("Turbine load").getByRole("button", { name }))
    expect(commands()).toEqual([
      { type: "closeBreaker" },
      { type: "openBreaker" },
      { type: "setLoadRate", rate: 1 },
      { type: "setLoadRate", rate: 3 },
      { type: "setLoadRate", rate: 5 },
      { type: "holdLoad" },
    ])
  })

  it("turns the setpoint by its knob, held until it is let go", () => {
    show()
    const knob = screen.getByRole("slider", { name: "Turbine load setpoint knob" })
    fireEvent.keyDown(knob, { key: "ArrowRight" })
    fireEvent.keyUp(knob, { key: "ArrowRight" })
    expect(commands()).toEqual([
      { type: "setLoadSetpoint", percent: 6, held: true },
      { type: "releaseLoadKnob" },
    ])
  })

  it("shows a refusal on the status LCD", () => {
    show({ status: ["Breaker open refused: unload first"] })
    expect(screen.getByLabelText("Status").textContent).toBe("Breaker open refused: unload first")
  })
})

describe("the reference temperature on the generator page", () => {
  beforeEach(() => {
    window.location.hash = "#generator"
  })
  afterEach(cleanup)

  const reading = (name: string) => plate("Reference temperature").getByRole("status", { name }).textContent
  const attribute = (id: string, name: string) => Number(screen.getByTestId(id).getAttribute(name))

  it("reads the reference, the coolant average and the difference, with a yellow zone beyond 2.8 K", () => {
    show({ referenceTemperature: 296.89, coolantAverage: 293.29 })

    expect(reading("Reference temperature")).toBe("296.9 °C")
    expect(reading("Coolant average")).toBe("293.3 °C")
    expect(reading("Difference")).toBe("-3.6 K")
    const zones = plate("Reference temperature")
      .getByRole("img", { name: "temperatureDifference scale" })
      .querySelectorAll("[data-level]")
    expect([...zones].map((zone) => [zone.getAttribute("data-side"), zone.getAttribute("data-at")])).toEqual([
      ["below", "-2.8"],
      ["above", "2.8"],
    ])
    cleanup()
    show({ referenceTemperature: 292, coolantAverage: 293.2 })
    expect(reading("Difference")).toBe("+1.2 K")
  })

  it("draws the programme, the setpoint, the block and the dot from the figures of the engine", () => {
    show({
      coolantProgramme: { atNoLoad: 290, atFullLoad: 310, band: 2, withdrawalBlock: 280 },
      loadSetpoint: 50,
      turbineLoad: 50,
      referenceTemperature: 300,
      coolantAverage: 300,
    })
    const diagram = screen.getByRole("img", { name: "Coolant average against turbine load" })

    expect(diagram.textContent).toContain("rod withdrawal blocked below 280 °C")
    expect(diagram.textContent).toContain("setpoint 50 %")
    // Half way along the load axis, on the line, which runs from no load to full load
    expect(attribute("programme-dot", "cx")).toBe(332)
    expect(attribute("programme-setpoint", "x1")).toBe(332)
    const line = (screen.getByTestId("programme-line").getAttribute("points") as string)
      .split(" ")
      .map((point) => Number(point.split(",")[1]))
    expect(attribute("programme-dot", "cy")).toBeCloseTo(((line[0] as number) + (line[1] as number)) / 2, 6)
    expect(screen.getByTestId("programme-band").getAttribute("points")?.split(" ")).toHaveLength(4)
  })

  it("holds the dot at the edge for a coolant off the diagram", () => {
    show({ coolantAverage: 50 })

    expect(attribute("programme-dot", "cy")).toBe(262)
  })

  it.each([
    [[], "#fff"],
    [[{ id: "off-programme", state: "new" }], "#ffd23f"],
    [[{ id: "off-programme", state: "acknowledged" }], "#ffd23f"],
    [[{ id: "off-programme", state: "cleared" }], "#fff"],
  ] as const)("colours the dot while the warning stands %o", (alarms, fill) => {
    show({ alarms })

    expect(screen.getByTestId("programme-dot").getAttribute("fill")).toBe(fill)
  })
})

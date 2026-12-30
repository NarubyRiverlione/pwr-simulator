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
const commands = () => send.mock.calls.map(([command]) => command)

describe("generator page", () => {
  beforeEach(() => {
    window.location.hash = "#generator"
    send.mockClear()
  })
  afterEach(cleanup)

  it("has the plates of synchronising, the breaker and the turbine load, and no other", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Generator")
    expect(
      [...document.querySelectorAll("main section")].map((section) => section.getAttribute("aria-label")),
    ).toEqual(["Synchroscope", "Speed trim", "Generator breaker", "Turbine load"])
  })

  it("shows the breaker open, with no output", () => {
    show()
    expect(text("Generator breaker lamp")).toBe("Open")
    expect(text("Electrical output")).toBe("0 MWe")
  })

  it("turns the needle of the synchroscope, with the turbine speed and the slip", () => {
    show({ synchroscopePhase: 0.25, rotorSpeed: 3002, slip: 2 })
    expect(screen.getByTestId("synchroscope-needle").getAttribute("transform")).toBe("rotate(90)")
    expect(text("Turbine speed")).toBe("3002 rpm")
    expect(text("Slip")).toBe("+2.0 rpm")
    cleanup()
    show({ slip: -0.01, breakerClosed: true })
    expect(text("Slip")).toBe("0.0 rpm")
  })

  it.each([
    [{}, "Breaker open"],
    [{ closeWaiting: true }, "Waiting for 12 o'clock"],
    [{ breakerClosed: true }, "On the grid"],
    [
      { synchronisingRefusal: "Breaker close cancelled: turbine tripped" },
      "Breaker close cancelled: turbine tripped",
    ],
  ])("shows the state of the synchronising %o", (changes, state) => {
    show(changes)
    expect(text("Synchronising")).toBe(state)
  })

  it("sends LOWER and RAISE, and shows CLOSE pressed while it waits", () => {
    show({ closeWaiting: true })
    for (const name of ["LOWER", "RAISE"]) fireEvent.click(plate("Speed trim").getByRole("button", { name }))
    expect(commands()).toEqual([
      { type: "trimSpeed", by: -1 },
      { type: "trimSpeed", by: 1 },
    ])
    expect(
      plate("Generator breaker").getByRole("button", { name: "CLOSE" }).getAttribute("aria-pressed"),
    ).toBe("true")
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

  it("sends CLOSE, OPEN, the rate and HOLD LOAD", () => {
    show()
    for (const name of ["CLOSE", "OPEN"])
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

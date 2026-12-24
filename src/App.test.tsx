import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import App from "./App.tsx"

const clock = () => screen.getByLabelText("Plant time").textContent
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
const load = (preset: string) => {
  fireEvent.click(screen.getByRole("button", { name: /^Preset:/ }))
  click(preset)
}
const pass = (milliseconds: number) => act(() => vi.advanceTimersByTime(milliseconds))

function setHidden(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden)
  fireEvent(document, new Event("visibilitychange"))
}

describe("App", () => {
  beforeEach(() => {
    window.location.hash = ""
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] })
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("opens in cold shutdown, running at 1×", () => {
    render(<App />)
    pass(5000)
    expect(clock()).toBe("00:00:05")
    expect(screen.getByRole("button", { name: "1×" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("group", { name: "Coolant average" }).textContent).toBe("Coolant average50 °C")
  })

  it("runs plant time at the playback speed", () => {
    render(<App />)
    click("60×")
    pass(2000)
    expect(clock()).toBe("00:02:00")
  })

  it("holds plant time while the tab is hidden", () => {
    render(<App />)
    click("10×")
    pass(1000)
    setHidden(true)
    pass(60_000)
    setHidden(false)
    expect(clock()).toBe("00:00:10")
    pass(1000)
    expect(clock()).toBe("00:00:20")
  })

  it("loads a preset at time zero, running at 1×, and stays on the page", () => {
    window.location.hash = "#reactor"
    render(<App />)
    click("10×")
    pass(1000)
    load("Hot standby")
    expect(clock()).toBe("00:00:00")
    pass(1000)
    expect(clock()).toBe("00:00:01")
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Reactor")
    click("Event log")
    const log = within(screen.getByRole("complementary"))
    expect(log.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "00:00:00 Loaded preset: Hot standby",
    ])
  })

  it("drops the rods on a scram right after a preset is loaded", () => {
    window.location.hash = "#reactor"
    render(<App />)
    const position = () => screen.getByRole("meter", { name: "SC withdrawn" }).getAttribute("aria-valuenow")
    load("Critical")
    expect(position()).toBe("100")
    click("SCRAM")
    pass(3000)
    expect(position()).toBe("0")
  })

  it("moves rods only while the lever is held, and lets go when a preset is loaded", () => {
    window.location.hash = "#reactor"
    render(<App />)
    const position = () => screen.getByRole("meter", { name: "SC withdrawn" }).getAttribute("aria-valuenow")
    const pull = () => fireEvent.keyDown(screen.getByRole("button", { name: "Out" }), { key: " " })
    load("Hot standby")
    click("SC")
    click("10×")
    pull()
    pass(3000)
    expect(position()).toBe("14")
    fireEvent.keyUp(screen.getByRole("button", { name: "Out" }), { key: " " })
    pass(3000)
    expect(position()).toBe("14")
    pull()
    load("Hot standby")
    click("SC")
    click("10×")
    pass(3000)
    expect(position()).toBe("0")
  })
})

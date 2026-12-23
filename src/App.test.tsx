import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import App from "./App.tsx"

const clock = () => screen.getByLabelText("Plant time").textContent
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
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

  it("opens in cold shutdown, paused", () => {
    render(<App />)
    pass(5000)
    expect(clock()).toBe("00:00:00")
    expect(screen.getByRole("button", { name: "Pause" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByText("Coolant average: 50 °C")).toBeTruthy()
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

  it("loads a preset paused at time zero and stays on the page", () => {
    window.location.hash = "#reactor"
    render(<App />)
    click("10×")
    pass(1000)
    click("Hot standby")
    pass(1000)
    expect(clock()).toBe("00:00:00")
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Reactor")
    click("Event log")
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "00:00:00 Loaded preset: Hot standby",
    ])
  })
})

import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PresetMenu } from "./PresetMenu.tsx"

const send = vi.fn()
const toggle = () => screen.getByRole("button", { name: /^Preset:/ })
const open = () => {
  render(<PresetMenu preset="critical" send={send} />)
  fireEvent.click(toggle())
}
const menu = () => screen.queryByRole("group", { name: "Preset" })

describe("PresetMenu", () => {
  afterEach(() => {
    cleanup()
    send.mockClear()
  })

  it("is closed at first and names the current preset", () => {
    render(<PresetMenu preset="critical" send={send} />)
    expect(toggle().textContent).toBe("Preset: Critical ▾")
    expect(toggle().getAttribute("aria-expanded")).toBe("false")
    expect(menu()).toBeNull()
  })

  it("lists every preset with the current one marked", () => {
    open()
    const items = [...(menu() as HTMLElement).querySelectorAll("button")]
    expect(items.map((item) => item.textContent)).toEqual([
      "Cold shutdown",
      "Hot standby",
      "Critical",
      "1 % power",
      "10 % power",
      "100 % power",
    ])
    expect(items.filter((item) => item.getAttribute("aria-pressed") === "true")).toEqual([items[2]])
  })

  it("loads the chosen preset and closes", () => {
    open()
    fireEvent.click(screen.getByRole("button", { name: "10 % power" }))
    expect(send).toHaveBeenCalledWith({ type: "loadPreset", preset: "power-10" })
    expect(menu()).toBeNull()
    expect(document.activeElement).toBe(toggle())
  })

  it("closes on the button, Escape or a press outside, and not on one inside", () => {
    open()
    fireEvent.click(toggle())
    expect(menu()).toBeNull()
    fireEvent.click(toggle())
    fireEvent.pointerDown(menu() as HTMLElement)
    fireEvent.keyDown(document, { key: "a" })
    expect(menu()).not.toBeNull()
    fireEvent.keyDown(document, { key: "Escape" })
    expect(menu()).toBeNull()
    fireEvent.click(toggle())
    fireEvent.pointerDown(document.body)
    expect(menu()).toBeNull()
    expect(send).not.toHaveBeenCalled()
  })
})

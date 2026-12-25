import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { act } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot = createEngine().snapshot()
const send = vi.fn()

const STARTUP = "Reference card: startup rate"
const BORON = "Reference card: boron dosing"
const button = (name: string) => screen.getByRole("button", { name })
const card = (name: string) => screen.queryByRole("dialog", { name })
const expanded = (name: string) => button(name).getAttribute("aria-expanded")

const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  })

describe("Reference cards", () => {
  beforeEach(() => {
    window.location.hash = "#reactor"
    send.mockClear()
    render(<Board snapshot={snapshot} send={send} />)
  })
  afterEach(cleanup)

  it("has a button on the neutron readings and on boron control only", () => {
    const buttons = screen.getAllByRole("button", { name: /^Reference card:/ })
    expect(buttons.map((found) => found.closest("section")?.querySelector("h2")?.textContent)).toEqual([
      "Neutrons",
      "Boron control",
    ])
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("shows the startup rate figures", () => {
    fireEvent.click(button(STARTUP))
    const text = card(STARTUP)?.textContent
    for (const figure of [
      "0.3 decades/minabout 87 sabout +75 pcmcomfortable",
      "0.5 decades/minabout 52 sabout +110 pcmtypical upper target",
      "1 decade/minabout 26 sabout +175 pcmcommon hard limit",
      "aim for about +50 to +100 pcm",
      "below 30 s blocks rod withdrawal and below 15 s scrams",
      "above 1 × 10⁻⁴ % power (10 000 counts/s). It scrams at 100 000 counts/s",
    ])
      expect(text).toContain(figure)
  })

  it("shows the boron dosing figures", () => {
    fireEvent.click(button(BORON))
    const text = card(BORON)?.textContent
    for (const figure of [
      "Near 825 ppm with the plant hot",
      "Up (borate)about 33 L of boric acidabout 17 s",
      "Down (dilute)about 245 L of waterabout 48 s",
      "1100 L, 20 s15 L, 8 sabout 0.4 ppmfine trim",
      "2250 L, 50 s30 L, 16 sabout 1 ppmnormal trim",
      "31,000 L, 3 min150 L, 1.3 minabout 4 to 5 ppmadjustment",
      "45,000 L, 17 min750 L, 7 minabout 20 ppmpower change",
      "525,000 L, 83 min3,500 L, 31 minabout 100 ppmstartup or shutdown",
      "about 12 pcm",
    ])
      expect(text).toContain(figure)
  })

  it("closes with the second click on its button", () => {
    expect(expanded(BORON)).toBe("false")
    fireEvent.click(button(BORON))
    expect(expanded(BORON)).toBe("true")
    fireEvent.click(button(BORON))
    expect(card(BORON)).toBeNull()
    expect(expanded(BORON)).toBe("false")
  })

  it("closes with its close button, which leaves the focus on the card's button", () => {
    fireEvent.click(button(STARTUP))
    fireEvent.click(button("Close reference card"))
    expect(card(STARTUP)).toBeNull()
    expect(document.activeElement).toBe(button(STARTUP))
  })

  it("stays open on a click elsewhere and while the controls are worked", () => {
    fireEvent.click(button(BORON))
    fireEvent.pointerDown(document.body)
    fireEvent.click(document.body)
    fireEvent.click(button("Start"))
    expect(send).toHaveBeenCalledWith({ type: "startInjection", kind: "borate", litres: 30 })
    expect(card(BORON)).not.toBeNull()
  })

  it("replaces the open card with the other one", () => {
    fireEvent.click(button(STARTUP))
    fireEvent.click(button(BORON))
    expect(screen.getAllByRole("dialog")).toEqual([card(BORON)])
    expect(expanded(STARTUP)).toBe("false")
  })

  it.each(["Escape", "ArrowRight", "ArrowLeft"])(
    "closes on leaving the page with %s from the card",
    (key) => {
      fireEvent.click(button(BORON))
      fireEvent.keyDown(button("Close reference card"), { key })
      goTo(window.location.hash)
      expect(window.location.hash).not.toBe("#reactor")
      goTo("#reactor")
      expect(screen.queryByRole("dialog")).toBeNull()
    },
  )

  it("stays open when a preset is loaded", () => {
    fireEvent.click(button(BORON))
    fireEvent.click(button("Preset: Cold shutdown ▾"))
    fireEvent.click(screen.getByRole("button", { name: "100 % power" }))
    expect(card(BORON)).not.toBeNull()
  })
})

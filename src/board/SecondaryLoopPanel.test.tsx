import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = {
  ...createEngine("hot-standby").snapshot(),
  steamGeneratorHeat: 30.4,
  bypassLimit: 39.8,
  bypassRoom: 9.4,
  steamPressure: 76.31,
  bypassOpening: 76.4,
  bypassSetpoint: 76.3,
  steamFlow: 580.2,
  feedwaterFlow: 579.6,
}

const show = () => render(<Board snapshot={snapshot} send={vi.fn()} />)
const text = (name: string) => screen.getByLabelText(name).textContent

describe("secondary loop panel", () => {
  beforeEach(() => {
    window.location.hash = "#secondary"
  })
  afterEach(cleanup)

  it("has the room on the bypass first on the wall, then steam pressure and bypass opening", () => {
    show()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Steam")
    const plates = screen.getAllByRole("region").map((plate) => plate.getAttribute("aria-label"))
    expect(plates.slice(0, 3)).toEqual(["Room on the bypass", "Steam", "Bypass"])
    expect(text("Heat to steam generators")).toBe("30.4 %")
    expect(text("Bypass limit")).toBe("39.8 %")
    expect(text("Room left")).toBe("9.4 %")
    expect(text("Steam pressure")).toBe("76.3 bar")
    expect(text("Bypass opening")).toBe("76 %")
  })

  it("marks the bypass limit at this pressure on the scale of the heat", () => {
    show()
    const scale = screen.getByRole("img", { name: "bypassHeat scale" })
    expect(scale.querySelector("[data-at]")?.getAttribute("data-at")).toBe("39.8")
  })

  it("shows what the controller holds and the flows on the desk, with nothing to operate", () => {
    show()
    expect(text("Bypass mode lamp")).toBe("Automatic")
    expect(text("Pressure setpoint")).toBe("76.3 bar")
    expect(text("Steam flow")).toBe("580 kg/s")
    expect(text("Feedwater flow")).toBe("580 kg/s")
    const desk = screen.getByRole("region", { name: "Bypass valve" }).parentElement as HTMLElement
    expect(within(desk).queryAllByRole("button")).toEqual([])
  })
})

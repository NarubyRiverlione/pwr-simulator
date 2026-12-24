import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { watchedLimits } from "../engine/protection/limits.ts"
import { Board } from "./Board.tsx"

// At power and working pressure every setpoint is watched
const base: Snapshot = {
  ...createEngine("hot-standby").snapshot(),
  limits: watchedLimits({ power: 50, blockedScrams: new Set(), atWorkingPressure: true }),
}

function show(page: string, changes: Partial<Snapshot> = {}) {
  window.location.hash = page
  render(<Board snapshot={{ ...base, ...changes }} send={vi.fn()} />)
}

const bands = (gauge: string) =>
  [...screen.getByRole("img", { name: `${gauge} scale` }).querySelectorAll("[data-at]")].map(
    (band) =>
      `${band.getAttribute("data-level")} ${band.getAttribute("data-side")} ${band.getAttribute("data-at")}`,
  )
const expected = (gauge: string) =>
  base.limits
    .filter((limit) => limit.gauge === gauge)
    .map((limit) => `${limit.level} ${limit.side} ${limit.at}`)
    .sort()

describe("gauges", () => {
  afterEach(cleanup)

  it.each([
    ["#reactor", ["power", "countRate", "coolantAverage", "marginToBoiling", "pressure"]],
    ["#primary", ["pressure", "flow", "coolantAverage", "marginToBoiling"]],
  ])("on %s have the bands of the snapshot's setpoints", (page, gauges) => {
    show(page)
    for (const gauge of gauges) {
      expect(expected(gauge).length).toBeGreaterThan(0)
      expect(bands(gauge).sort()).toEqual(expected(gauge))
    }
  })

  it("moves a band with its setpoint, as the board holds none", () => {
    show("#primary", { limits: [{ gauge: "flow", level: "scram", side: "below", at: 42 }] })
    expect(bands("flow")).toEqual(["scram below 42"])
    expect(bands("pressure")).toEqual([])
  })

  it.each(["#reactor", "#primary"])("shows the margin to boiling on %s", (page) => {
    show(page, { marginToBoiling: 27.34 })
    expect(screen.getByLabelText("Margin to boiling").textContent).toContain("27.3 K")
  })

  it.each([
    [0, "0 %"],
    [99.4, "99 %"],
    [99.6, "100 %"],
    [100.4, "100 %"],
  ])("writes a power of %s percent as %s", (power, text) => {
    show("#reactor", { power })
    expect(screen.getByLabelText("Reactor power").textContent).toBe(text)
  })
})

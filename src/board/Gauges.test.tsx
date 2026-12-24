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
    ["#reactor", ["power", "countRate", "period", "coolantAverage", "marginToBoiling", "pressure"]],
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

  it("moves both period bands with their setpoints", () => {
    show("#reactor", {
      limits: [
        { gauge: "period", level: "alarm", side: "below", at: 77 },
        { gauge: "period", level: "scram", side: "below", at: 44 },
      ],
    })
    expect(bands("period")).toEqual(["alarm below 77", "scram below 44"])
  })

  // Percent along the period scale, from the short end
  const periodScale = () => screen.getByRole("img", { name: "period scale" })
  const needle = () =>
    Number.parseFloat(periodScale().querySelector<HTMLElement>(".needle")?.style.left ?? "")
  const bandEnd = (level: string) =>
    Number.parseFloat(periodScale().querySelector<HTMLElement>(`[data-level="${level}"]`)?.style.width ?? "")

  it.each([
    ["an infinite", null],
    ["a negative", -80],
    ["a short negative", -3],
    ["a zero", 0],
    ["a long", 5000],
  ])("puts the needle of %s period at the long end", (_, period) => {
    show("#reactor", { period })
    expect(needle()).toBe(100)
  })

  it.each([0.5, 5])("puts the needle of a period of %s s at the short end", (period) => {
    show("#reactor", { period })
    expect(needle()).toBe(0)
  })

  it("puts the needle of a short period in the band it is in", () => {
    show("#reactor", { period: 10 })
    expect(needle()).toBeLessThan(bandEnd("scram"))
    cleanup()
    show("#reactor", { period: 20 })
    expect(needle()).toBeGreaterThan(bandEnd("scram"))
    expect(needle()).toBeLessThan(bandEnd("alarm"))
    cleanup()
    show("#reactor", { period: 100 })
    expect(needle()).toBeGreaterThan(bandEnd("alarm"))
    expect(needle()).toBeLessThan(100)
  })

  it.each(["Hot leg", "Cold leg", "Fuel temperature", "Pressurizer level"])("gives %s no scale", (name) => {
    show("#primary")
    expect(screen.getByLabelText(name).parentElement?.querySelector(".scale")).toBeNull()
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

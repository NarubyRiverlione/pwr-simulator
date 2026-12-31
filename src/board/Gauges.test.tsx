import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Engine, Snapshot } from "../engine/index.ts"
import type { ScramId } from "../engine/protection/scrams.ts"
import { watchedLimits } from "../engine/protection/limits.ts"
import { blockZones } from "../engine/protection/scrams.ts"
import { Board } from "./Board.tsx"

// At power and working pressure every setpoint is watched
const base: Snapshot = {
  ...createEngine("hot-standby").snapshot(),
  limits: [
    ...watchedLimits({ power: 50, blockedScrams: new Set(), atWorkingPressure: true }),
    ...blockZones(new Set()),
  ],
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
    ["#reactor", ["power", "intermediateRange", "countRate", "period", "coolantAverage", "pressure"]],
    ["#primary", ["pressure", "flow", "deltaT", "coolantAverage", "marginToBoiling"]],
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

  const zones = (gauge: string) => bands(gauge).filter((band) => !band.startsWith("alarm"))

  it("shows the block zones and red bands until the scram is blocked, and again after", () => {
    const engine = createEngine("critical")
    const read = () => {
      cleanup()
      show("#reactor", engine.snapshot())
      return ["countRate", "intermediateRange", "power"].map(zones)
    }
    const low = ["block above 10", "scram above 25"]
    const source = ["block above 10000", "scram above 100000"]
    const high = "scram above 109"
    // The critical preset has the source range blocked
    expect(read()).toEqual([[], low, [...low, high]])
    engine.send({ type: "blockScram", scram: "source-range", on: false })
    expect(read()).toEqual([source, low, [...low, high]])
    engine.send({ type: "blockScram", scram: "source-range", on: true })
    expect(read()).toEqual([[], low, [...low, high]])
  })

  it("shows the warning zones until the scram is blocked, keeping the 103 % and 109 % bands", () => {
    const warnings = (blockedScrams: ReadonlySet<ScramId>) => {
      cleanup()
      const limits = watchedLimits({ power: 50, blockedScrams, atWorkingPressure: true })
      show("#reactor", { limits })
      return ["countRate", "intermediateRange", "power"].map((gauge) =>
        bands(gauge)
          .filter((band) => band.startsWith("alarm"))
          .sort(),
      )
    }
    expect(warnings(new Set())).toEqual([
      ["alarm above 50000"],
      ["alarm above 20"],
      ["alarm above 103", "alarm above 20"],
    ])
    expect(warnings(new Set(["source-range", "intermediate-range", "power-range-low"]))).toEqual([
      [],
      [],
      ["alarm above 103"],
    ])
    expect(bands("power")).toContain("scram above 109")
  })

  const sourceRange = (engine: Engine) => {
    cleanup()
    show("#reactor", engine.snapshot())
    const scale = screen.getByRole("img", { name: "countRate scale" })
    return {
      text: screen.getByLabelText("Source range").textContent,
      needles: scale.querySelectorAll(".needle").length,
      bands: bands("countRate").length,
      off: scale.classList.contains("off"),
    }
  }
  const OFF = { text: "OFF", needles: 0, bands: 0, off: true }
  const ON = { text: expect.stringContaining("counts/s"), needles: 1, bands: 3, off: false }

  it("shows the source range as off while blocked, and reading again once unblocked by hand", () => {
    const engine = createEngine("critical")
    expect(sourceRange(engine)).toEqual(OFF)
    engine.send({ type: "blockScram", scram: "source-range", on: false })
    expect(sourceRange(engine)).toEqual(ON)
    engine.send({ type: "blockScram", scram: "source-range", on: true })
    expect(sourceRange(engine)).toEqual(OFF)
  })

  it("reads the source range again once its block drops out as power falls", () => {
    const engine = createEngine("critical")
    engine.send({ type: "scram" })
    expect(sourceRange(engine)).toEqual(OFF)
    for (let step = 0; step < 100_000 && engine.snapshot().blockedScrams.length > 0; step++) engine.step()
    expect(engine.snapshot().blockedScrams).toEqual([])
    // Below the block point there is no block to show a yellow zone for, only the red band
    expect(sourceRange(engine)).toEqual({ ...ON, bands: expect.any(Number) })
    expect(bands("countRate")).toContain("scram above 100000")
  })

  // Left edge and width in percent of the scale
  const span = (gauge: string, level: string) => {
    const band = screen
      .getByRole("img", { name: `${gauge} scale` })
      .querySelector<HTMLElement>(`[data-level="${level}"]`)
    return [Number.parseFloat(band?.style.left ?? ""), Number.parseFloat(band?.style.width ?? "")]
  }

  it.each(["countRate", "intermediateRange", "power"])("draws the red band of %s over its zone", (gauge) => {
    show("#reactor")
    const [zone = 0] = span(gauge, "block")
    const [red = 0] = span(gauge, "scram")
    expect(zone).toBeGreaterThan(0)
    expect(red).toBeGreaterThan(zone)
    const drawn = [...screen.getByRole("img", { name: `${gauge} scale` }).querySelectorAll("[data-at]")]
    expect(drawn[0]?.getAttribute("data-level")).toBe("block")
  })

  it("reads the reactor power on a logarithmic intermediate range", () => {
    const at = (power: number) => {
      cleanup()
      show("#reactor", { power })
      const scale = screen.getByRole("img", { name: "intermediateRange scale" })
      return Number.parseFloat(scale.querySelector<HTMLElement>(".needle")?.style.left ?? "")
    }
    expect(at(1e-6)).toBe(0)
    // Each decade takes the same length
    expect(at(1e-2) - at(1e-3)).toBeCloseTo(at(10) - at(1))
    expect(at(100)).toBeLessThan(100)
    expect(screen.getByLabelText("Intermediate range").textContent).toBe("1.0e-3 A")
  })

  it.each([
    [8e-7, "0 A"],
    [0.0004, "4.0e-9 A"],
  ])("writes a power of %s as %s on the intermediate range only", (power, text) => {
    show("#reactor", { power })
    expect(screen.getByLabelText("Intermediate range").textContent).toBe(text)
    expect(screen.getByLabelText("Reactor power").textContent).toBe("0.0 %")
    cleanup()
    show("", { power })
    expect(screen.getByRole("group", { name: "Power" }).textContent).toBe("Power0.0 %")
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

  it("shows the margin to boiling on the primary loop panel and the primary overview, not the reactor panel", () => {
    show("#primary", { marginToBoiling: 27.34 })
    expect(screen.getByLabelText("Margin to boiling").textContent).toBe("27.3 K")
    cleanup()
    show("", { marginToBoiling: 27.34 })
    expect(screen.getByRole("group", { name: "Margin to boiling" }).textContent).toContain("27 K")
    cleanup()
    show("#reactor", { marginToBoiling: 27.34 })
    expect(screen.queryByLabelText("Margin to boiling")).toBeNull()
    expect(screen.queryByRole("img", { name: "marginToBoiling scale" })).toBeNull()
  })

  it.each([
    [0, "0.0 %"],
    [99.4, "99.4 %"],
    [99.96, "100.0 %"],
    [100.4, "100.4 %"],
  ])("writes a power of %s percent as %s", (power, text) => {
    show("#reactor", { power })
    expect(screen.getByLabelText("Reactor power").textContent).toBe(text)
  })
})

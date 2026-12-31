import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"
import { loadOnBoard } from "./loadOnBoard.ts"

const base = createEngine("hot-standby").snapshot()
const send = vi.fn()

// A snapshot with the control banks this far out, in percent, or this much boron, and this count rate
function at(countRate: number, a = 0, b = 0, boron = 825): Snapshot {
  return { ...base, countRate, boron, rods: { ...base.rods, A: [a, a], B: [b, b] } }
}

const button = (name: string) => screen.getByRole("button", { name })
const press = (name: string) => fireEvent.click(button(name))
const read = (name: string) => screen.getByLabelText(name, { selector: "output" }).textContent
const titles = () => Array.from(document.querySelectorAll(".point title"), (title) => title.textContent)
const centres = (name: "cx" | "cy") =>
  Array.from(document.querySelectorAll(".point"), (point) => Number(point.getAttribute(name)))

function open(snapshot: Snapshot) {
  const view = render(<Board snapshot={snapshot} send={send} />)
  const set = (next: Snapshot) => view.rerender(<Board snapshot={next} send={send} />)
  const take = (next: Snapshot) => {
    set(next)
    press("Take point")
  }
  return { set, take }
}

describe("1/M plot", () => {
  beforeEach(() => {
    window.location.hash = "#reactor"
  })
  afterEach(cleanup)

  it("takes the place of the core display, and gives it back", () => {
    open(at(10))
    expect(screen.queryByLabelText("1/M plot")).toBeNull()
    press("Show plot")
    expect(screen.getByLabelText("1/M plot")).toBeDefined()
    // Still there, hidden, to hold the size of the plate
    expect(screen.getByLabelText("Core display").parentElement?.className).toBe("core-slot plotting")
    press("Show core")
    expect(screen.getByLabelText("Core display")).toBeDefined()
    expect(screen.queryByLabelText("1/M plot")).toBeNull()
  })

  it("has a reference card while it is shown", () => {
    open(at(10))
    const name = "Reference card: 1/M plot"
    expect(screen.queryByRole("button", { name })).toBeNull()
    press("Show plot")
    press(name)
    expect(screen.getByRole("dialog", { name }).textContent).toContain("At 0 the core is critical")
    press("Close reference card")
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("plots points by rods and predicts critical", () => {
    const { set, take } = open(at(10))
    press("Show plot")
    expect(button("Remove last").hasAttribute("disabled")).toBe(true)
    take(at(10))
    expect(read("Predicted critical")).toBe("—")
    take(at(20, 100))
    // 228 steps, half the count rate: zero is as far again
    expect(read("Predicted critical")).toBe("456 steps")
    expect(titles()).toEqual(["0 steps, 1/M 1.000", "228 steps, 1/M 0.500"])
    const [left, right] = centres("cx")
    const [high, low] = centres("cy")
    expect(right).toBeGreaterThan(left as number)
    expect(low).toBeGreaterThan(high as number)
    expect(document.querySelector(".prediction")).not.toBeNull()

    set(at(20, 100, 50))
    expect(read("Control banks")).toBe("342 steps")
    const banks = screen.getByRole("table", { name: "Control bank positions" })
    const rows = Array.from(banks.querySelectorAll("tr"), (row) =>
      Array.from(row.children, (cell) => cell.textContent),
    )
    expect(rows).toEqual([
      ["A", "100 %"],
      ["B", "50 %"],
      ["C", "0 %"],
      ["D", "0 %"],
    ])

    const marked = () => Array.from(document.querySelectorAll(".point"), (p) => p.classList.contains("last"))
    expect(marked()).toEqual([false, true])

    press("Remove last")
    expect(marked()).toEqual([true])
    expect(titles()).toHaveLength(1)
    expect(read("Predicted critical")).toBe("—")
    expect(document.querySelector(".prediction")).toBeNull()
  })

  it("keeps a point with 1/M above 1 on the chart", () => {
    const { take } = open(at(20))
    press("Show plot")
    take(at(20))
    take(at(8, 50))
    expect(Math.min(...centres("cy"))).toBeGreaterThanOrEqual(0)
    expect(read("Predicted critical")).toBe("—")
  })

  it("shows a prediction past the end of the axis as a number", () => {
    const { take } = open(at(10))
    press("Show plot")
    take(at(10))
    take(at(10.5, 100))
    expect(read("Predicted critical")).toBe("4788 steps")
    expect(Number(document.querySelector(".prediction")?.getAttribute("x2"))).toBeLessThanOrEqual(400)
  })

  it("plots points against boron after a new plot", () => {
    const { take } = open(at(10))
    press("Show plot")
    take(at(10))
    press("New plot")
    press("Against boron")
    expect(titles()).toEqual([])
    take(at(10, 0, 0, 825))
    take(at(20, 0, 0, 746.5))
    expect(read("Predicted critical")).toBe("668 ppm")
    expect(titles()).toEqual(["825 ppm, 1/M 1.000", "747 ppm, 1/M 0.500"])
    const [first, second] = centres("cx")
    expect(second).toBeLessThan(first as number)
    expect(screen.getByLabelText("1/M chart").textContent).toContain("Boron concentration (ppm)")
  })

  it("takes no point with the source range off, and says why", () => {
    open({ ...at(10), blockedScrams: ["source-range"] })
    press("Show plot")
    expect(button("Take point").hasAttribute("disabled")).toBe(true)
    expect(screen.getByLabelText("1/M plot").textContent).toContain("the source range is off")
  })

  it.each([
    ["a wide window, among its buttons", false, "plot-controls"],
    ["a narrow one, apart from them", true, "plot"],
  ])("puts the note on the source range, in %s", (_, narrow, parent) => {
    vi.stubGlobal("matchMedia", () => ({ matches: narrow }))
    open({ ...at(10), blockedScrams: ["source-range"] })
    press("Show plot")
    expect(screen.getByText(/the source range is off/).parentElement?.className).toBe(parent)
    vi.unstubAllGlobals()
  })

  it("draws the chart to the size it gets", () => {
    let resize: (width: number, height: number) => void = vi.fn()
    const disconnect = vi.fn()
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(changed: ResizeObserverCallback) {
          resize = (width, height) =>
            changed([{ contentRect: { width, height } } as ResizeObserverEntry], this as never)
        }
        observe = vi.fn()
        disconnect = disconnect
      },
    )
    open(at(10))
    press("Show plot")
    const chart = screen.getByLabelText("1/M chart")
    act(() => resize(300, 340))
    expect(chart.getAttribute("viewBox")).toBe("0 0 300 340")
    act(() => resize(0, 0))
    expect(chart.getAttribute("viewBox")).toBe("0 0 300 340")
    press("Show core")
    expect(disconnect).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it("keeps points and view across pages, and loses them on a preset load", () => {
    const { set, take } = open(at(10))
    press("Show plot")
    take(at(10))
    for (const page of ["#primary", "#reactor"]) {
      window.location.hash = page
      fireEvent(window, new HashChangeEvent("hashchange"))
    }
    expect(titles()).toHaveLength(1)

    loadOnBoard(set, at(10), "Critical")
    expect(send).toHaveBeenCalledWith({ type: "loadPreset", preset: "critical" })
    expect(screen.getByLabelText("Core display")).toBeDefined()
    press("Show plot")
    expect(titles()).toEqual([])
  })
})

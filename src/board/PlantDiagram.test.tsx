import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { GUIDE } from "./guide.ts"
import { PlantDiagram } from "./PlantDiagram.tsx"

afterEach(cleanup)

// The names of the texts of the components: the headings of chapter 3 of the document
function components() {
  const from = GUIDE.findIndex(({ id }) => id === "the-components")
  const to = GUIDE.findIndex(({ level }, index) => index > from && level === 2)
  return GUIDE.slice(from, to).flatMap(({ level, id }) => (level === 4 && id !== undefined ? [id] : []))
}

const draw = (onOpen = vi.fn(), marked?: string) =>
  render(<PlantDiagram onOpen={onOpen} marked={marked} />).container
const drawn = (container: HTMLElement, attribute: string) =>
  [...container.querySelectorAll(`[${attribute}]`)].map((part) => part.getAttribute(attribute))

// Those the drawing leaves out, being an overview at a high level: the guide keeps their text
const NOT_DRAWN = ["steam-relief-valves", "steam-safety-valves", "feedwater-valve"]

describe("the plant diagram", () => {
  it("shows the reactor and every component of chapter 3 but three valves, and no other", () => {
    for (const id of NOT_DRAWN) expect(components()).toContain(id)
    expect([...new Set(drawn(draw(), "data-guide"))].sort()).toEqual(
      ["the-reactor", ...components().filter((id) => !NOT_DRAWN.includes(id))].sort(),
    )
  })

  it("names every name with a component, so that no part is left out unseen", () => {
    const loose = [...draw().querySelectorAll("text.name")].filter(
      (name) => !name.matches(".loop, [data-guide] *"),
    )
    expect(loose.map((name) => name.textContent)).toEqual([])
  })

  it("has one turbine, the separator, reheater and heaters as built, and as valves only makeup and reject", () => {
    const container = draw()
    for (const name of ["Moisture separator", "Reheater", "Low pressure heater", "High pressure heater"])
      expect(screen.getByRole("button", { name })).toBeTruthy()
    expect(screen.getByText("Extraction steam")).toBeTruthy()
    for (const gone of [
      "pressure turbine",
      "not installed",
      "Not installed",
      "relief",
      "safety",
      "Isolation",
    ])
      expect(container.textContent).not.toContain(gone)
    expect(screen.getByRole("button", { name: "Turbine" }).textContent).toBe("Turbine")
    const valves = [...container.querySelectorAll(".valve")].map((valve) =>
      valve.closest("[role=button]")?.getAttribute("aria-label"),
    )
    expect(valves).toEqual(["Reject", "Makeup"])
  })

  it.each([
    ["Makeup", "hotwell"],
    ["Reject", "hotwell"],
    ["Bypass", "bypass-valve"],
  ])("opens from %s the text %s", (name, id) => {
    const onOpen = vi.fn()
    draw(onOpen)
    fireEvent.click(screen.getByRole("button", { name }))
    expect(onOpen.mock.calls).toEqual([[id]])
  })

  it("marks all that has the text of the hotwell", () => {
    draw(vi.fn(), "hotwell")
    const current = [...document.querySelectorAll("[aria-current]")]
    expect(current.map((part) => part.getAttribute("aria-label"))).toEqual(["Hotwell", "Reject", "Makeup"])
  })

  it("gives the name of the text on a click, Enter and space, and on no other key", () => {
    const onOpen = vi.fn()
    draw(onOpen)
    const pumps = screen.getByRole("button", { name: "Reactor coolant pumps" })
    fireEvent.click(pumps)
    fireEvent.keyDown(pumps, { key: "Enter" })
    fireEvent.keyDown(pumps, { key: " " })
    fireEvent.keyDown(pumps, { key: "a" })
    expect(onOpen.mock.calls).toEqual(Array(3).fill(["reactor-coolant-pumps"]))
  })

  it("can be reached with Tab at every component, and nowhere else", () => {
    const container = draw()
    const focusable = [...container.querySelectorAll("[tabindex], a, button")]
    expect(focusable).toEqual(screen.getAllByRole("button"))
    // The reactor, the components that are drawn, and makeup and reject
    expect(focusable).toHaveLength(1 + components().length - NOT_DRAWN.length + 2)
    for (const part of focusable) expect(part.getAttribute("aria-label")).toBeTruthy()
  })

  it("has the support systems of the turbine, each with its own text", () => {
    const onOpen = vi.fn()
    draw(onOpen)
    for (const name of ["Lube oil pump", "Jacking oil pump", "Turning gear", "Gland steam"])
      fireEvent.click(screen.getByRole("button", { name }))
    expect(onOpen.mock.calls).toEqual([
      ["lube-oil-pump"],
      ["jacking-oil-pump"],
      ["turning-gear"],
      ["gland-steam"],
    ])
  })

  it("draws the generator and the grid as one part", () => {
    const onOpen = vi.fn()
    draw(onOpen)
    const generator = screen.getByRole("button", { name: "Generator" })
    expect(generator.textContent).toContain("Grid")
    fireEvent.click(screen.getByText("Grid"))
    expect(onOpen.mock.calls).toEqual([["generator"]])
  })

  it("has every arrow on a straight stretch of a pipe, clear of its ends and pointing along the flow", () => {
    const container = draw()
    // The level and upright stretches of the pipes, each in the direction it is drawn
    const stretches = [...container.querySelectorAll(".flow, .extraction")].flatMap((pipe) => {
      let [x, y] = [0, 0]
      return [...(pipe.getAttribute("d") ?? "").matchAll(/([MHVh])([\d\s.]+)/g)].flatMap(
        ([, command, values]) => {
          const [first = 0, second = 0] = (values ?? "").trim().split(" ").map(Number)
          const from = { x, y }
          if (command === "M") [x, y] = [first, second]
          else if (command === "V") y = first
          else x = command === "h" ? x + first : first
          return command === "M" ? [] : [{ from, to: { x, y } }]
        },
      )
    })
    const lies = (arrow: Element) => {
      const [x = 0, y = 0, turn = 0] = (arrow.getAttribute("transform")?.match(/-?[\d.]+/g) ?? []).map(Number)
      const way = {
        x: Math.round(Math.cos((turn * Math.PI) / 180)),
        y: Math.round(Math.sin((turn * Math.PI) / 180)),
      }
      return stretches.some(({ from, to }) => {
        const length = Math.hypot(to.x - from.x, to.y - from.y)
        const along = (x - from.x) * way.x + (y - from.y) * way.y
        return (
          (to.x - from.x) / length === way.x &&
          (to.y - from.y) / length === way.y &&
          (x - from.x) * way.y === (y - from.y) * way.x &&
          along >= 10 &&
          along <= length - 10
        )
      })
    }
    const off = [...container.querySelectorAll(".arrow")].filter((arrow) => !lies(arrow))
    expect(off.map((arrow) => arrow.getAttribute("transform"))).toEqual([])
  })
})

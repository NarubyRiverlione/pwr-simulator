import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { GUIDE, guideId } from "./guide.ts"
import { PlantDiagram } from "./PlantDiagram.tsx"

afterEach(cleanup)

// The names of the texts of the components: the headings of chapter 3 of the document
function components() {
  const from = GUIDE.findIndex(({ id }) => id === "the-components")
  const to = GUIDE.findIndex(({ level }, index) => index > from && level === 2)
  return GUIDE.slice(from, to).flatMap(({ level, id }) => (level === 4 && id !== undefined ? [id] : []))
}

const draw = (onOpen = vi.fn()) => render(<PlantDiagram onOpen={onOpen} />).container
const drawn = (container: HTMLElement, attribute: string) =>
  [...container.querySelectorAll(`[${attribute}]`)].map((part) => part.getAttribute(attribute))

describe("the plant diagram", () => {
  it("shows the reactor and every component of chapter 3, and no other", () => {
    expect(components().length).toBeGreaterThan(0)
    expect(drawn(draw(), "data-guide").sort()).toEqual(["the-reactor", ...components()].sort())
  })

  it("names what it draws without a heading, so that no part is left out unseen", () => {
    const container = draw()
    const unheaded = drawn(container, "data-unheaded")
    expect(unheaded.sort()).toEqual(["Deaerator valve", "Main steam isolation valves", "Makeup", "Reject"])
    for (const name of unheaded) expect(components()).not.toContain(guideId(name ?? ""))
    // Every name belongs to a component, to one of those, to what is not installed, or says there are four loops
    const loose = [...container.querySelectorAll("text.name")].filter(
      (name) => !name.matches(".loop, [data-guide] *, [data-unheaded] *, .absent *"),
    )
    expect(loose.map((name) => name.textContent)).toEqual([])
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
    expect(focusable).toHaveLength(components().length + 1)
    for (const part of focusable) expect(part.getAttribute("aria-label")).toBeTruthy()
  })

  it("draws the turbine valve and both turbines as one part, and greys out only what is not built", () => {
    const onOpen = vi.fn()
    draw(onOpen)
    const absent = screen.getByRole("group", { name: "Not installed yet" })
    expect(absent.textContent).toContain("Separator")
    for (const name of ["Generator", "Grid", "Isolation", "valve", "pressure"])
      expect(absent.textContent).not.toContain(name)
    expect(absent.querySelector("[tabindex], [data-guide]")).toBeNull()
    fireEvent.click(screen.getByText("Separator and reheater,"))
    expect(onOpen).not.toHaveBeenCalled()

    const turbine = screen.getByRole("button", { name: "Turbine" })
    for (const name of ["High pressure", "Low pressure", "valve"]) expect(turbine.textContent).toContain(name)
    fireEvent.click(screen.getByText("Low pressure"))
    expect(onOpen.mock.calls).toEqual([["turbine"]])
  })

  it("draws the generator and the grid as one part", () => {
    const onOpen = vi.fn()
    draw(onOpen)
    const generator = screen.getByRole("button", { name: "Generator" })
    expect(generator.textContent).toContain("Grid")
    fireEvent.click(screen.getByText("Grid"))
    expect(onOpen.mock.calls).toEqual([["generator"]])
  })
})

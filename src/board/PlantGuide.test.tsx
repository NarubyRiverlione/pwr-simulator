import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import text from "../../docs/plant/guide.md?raw"
import { BYPASS_SETPOINT, CONDENSER_SHUT_OFF, createBypass } from "../engine/bypass.ts"
import { createCondensatePumps } from "../engine/condensatePumps.ts"
import { COOLING_PUMP_COUNT } from "../engine/condenser.ts"
import { FULL_POWER_MW } from "../engine/core/core.ts"
import { OUTSIDE_TEMPERATURE } from "../engine/deaerator.ts"
import { createFeedPumps } from "../engine/feedPumps.ts"
import { FULL_LOAD_STEAM, saturationAt } from "../engine/feedwater.ts"
import { HIGH_PRESSURE_EXTRACTION } from "../engine/turbine.ts"
import {
  createEngine,
  LOAD_SETPOINT_RANGE,
  START_UP_FEED_MOST,
  STEAM_RELIEF_OPENS,
  TURBINE_SPEEDS,
} from "../engine/index.ts"
import { NATURAL_CIRCULATION, PUMP_COUNT, PUMP_HEAT_MW } from "../engine/loop.ts"
import { HOT_SETPOINT } from "../engine/pressureControl.ts"
import { createPrimaryLoop } from "../engine/primary.ts"
import { PRESETS } from "../engine/presets.ts"
import { deaeratorLowTrips, LIMITS } from "../engine/protection/limits.ts"
import { TURBINE_TRIP_SCRAM } from "../engine/protection/scrams.ts"
import { residualHeatRemovalBlock, residualHeatRemovalPower } from "../engine/rhr.ts"
import { createGlandSteam } from "../engine/glandSteam.ts"
import { createTurbineOil } from "../engine/turbineOil.ts"
import { GEAR_SPEED } from "../engine/turningGear.ts"
import { createSteamValves, STEAM_PRESSURE_ZONES } from "../engine/steamValves.ts"
import { createVacuum, STANDBY_START, VACUUM_PUMP_COUNT } from "../engine/vacuum.ts"
import { GUIDE, guideId } from "./guide.ts"
import { PlantGuide } from "./PlantGuide.tsx"

const scrolled = vi.fn()
// jsdom has no layout, and so no scrolling
beforeEach(() => {
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled(this.id)
    // As a browser may, which an effect must not pass on to React
    return Promise.resolve()
  }
  scrolled.mockClear()
})
afterEach(cleanup)

const plain = (marked: string) =>
  marked.replace(/^#+ /gm, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim()

describe("the plant guide", () => {
  const shown = () => screen.getByRole("article")

  it("shows every part of the document, in its order", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    // The headings and paragraphs, in their columns and groups
    const parts = [...shown().querySelectorAll("h1, h2, h3, h4, p")].map((part) => part.textContent)
    expect(plain(parts.join("\n"))).toBe(plain(text))
    for (const [tag, mark] of [
      ["h1", "# "],
      ["h2", "## "],
      ["h3", "### "],
      ["h4", "#### "],
    ] as const)
      expect(shown().querySelectorAll(tag)).toHaveLength(
        text.split(/\r?\n/).filter((line) => line.startsWith(mark)).length,
      )
    expect(shown().querySelectorAll("strong")).toHaveLength((text.split("**").length - 1) / 2)
  })

  it("uses no markup that would be shown as it is written", () => {
    // Lists, tables, quotes, code, links, images, single stars or underscores, and deeper headings
    expect(text).not.toMatch(/^\s*([-+*] |\d+\. |[|>]|#{5})/m)
    expect(text.replace(/\*\*/g, "")).not.toMatch(/[`*_]|\]\(|</)
  })

  it("has a name of its own for every chapter and component, taken from its heading", () => {
    const ids = GUIDE.flatMap(({ id }) => id ?? [])
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(expect.arrayContaining(["the-reactor", "the-components", "pressurizer"]))
    expect(guideId("2. The reactor")).toBe("the-reactor")
  })

  const chapters = () => within(screen.getByRole("navigation", { name: "Chapters" }))
  const line = (name: string) => chapters().getByRole("button", { name })
  const listed = (name: string) => chapters().queryByRole("button", { name })
  const fold = () => chapters().getByRole("button", { name: "Components" })
  const toDiagram = () => fireEvent.click(screen.getByRole("button", { name: "To the diagram" }))
  const diagram = () => within(screen.getByRole("group", { name: "Plant diagram" }))
  const part = (name: string) => diagram().getByRole("button", { name })
  const current = () =>
    screen.getByRole("group", { name: "Plant diagram" }).querySelectorAll("[aria-current]")
  // The headings of what is marked at its text
  const marked = () =>
    [...shown().querySelectorAll("section.marked")].map((text) => text.firstChild?.textContent)

  it("opens at its top, and goes to a chapter from the list", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    expect(scrolled.mock.calls).toEqual([["guide"]])
    fireEvent.click(line("4. What surprises a new operator"))
    expect(scrolled).toHaveBeenLastCalledWith("what-surprises-a-new-operator")
    expect(fold().getAttribute("aria-expanded")).toBe("false")
  })

  it("folds the components of chapter 3 in and out, folded at first", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    expect(listed("Condenser")).toBeNull()
    fireEvent.click(fold())
    expect(fold().getAttribute("aria-expanded")).toBe("true")
    expect(listed("Condenser")).toBeTruthy()
    fireEvent.click(fold())
    expect(listed("Condenser")).toBeNull()
  })

  it.each([
    ["from the list", () => fireEvent.click(line("3. The components"))],
    ["by a click in the diagram", () => fireEvent.click(part("Condenser"))],
  ])("unfolds the components when the chapter or one of them is opened %s", (_, choose) => {
    render(<PlantGuide onBack={vi.fn()} />)
    choose()
    expect(fold().getAttribute("aria-expanded")).toBe("true")
  })

  it.each(["the-components", "condenser"])("opens unfolded at %s", (at) => {
    render(<PlantGuide at={at} onBack={vi.fn()} />)
    expect(listed("Deaerator")).toBeTruthy()
  })

  it("leaves the components folded when it opens at the reactor", () => {
    render(<PlantGuide at="the-reactor" onBack={vi.fn()} />)
    expect(listed("Deaerator")).toBeNull()
  })

  it("lists every component, and leads to those that are not in the diagram", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    fireEvent.click(fold())
    const names = [...shown().querySelectorAll("h4")].map((heading) => heading.textContent)
    for (const name of names) expect(line(name ?? "")).toBeTruthy()
    for (const name of ["Steam relief valves", "Steam safety valves", "Feedwater valve"]) {
      fireEvent.click(line(name))
      expect(scrolled).toHaveBeenLastCalledWith(guideId(name))
      expect(marked()).toEqual([name])
      expect(line(name).getAttribute("aria-current")).toBe("true")
    }
  })

  it("has the plant diagram at the top of chapter 3", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    const chapter = screen.getByRole("heading", { name: "3. The components" }).closest("section")
    const figure = screen.getByRole("group", { name: "Plant diagram" }).closest("figure")
    expect(chapter?.querySelector("figure, h3")).toBe(figure)
    expect(current()).toHaveLength(0)
    expect(marked()).toEqual([])
  })

  it.each([
    ["Condenser", "condenser", "Condenser"],
    ["Reactor", "the-reactor", "2. The reactor"],
  ])("marks %s on a click in the diagram, at its text too, and goes there", (name, id, heading) => {
    render(<PlantGuide onBack={vi.fn()} />)
    fireEvent.click(part(name))
    expect(scrolled).toHaveBeenLastCalledWith(id)
    expect([...current()]).toEqual([part(name)])
    expect(marked()).toEqual([heading])
  })

  it("goes back to the diagram with one button, which focuses what was opened", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    expect(screen.getAllByRole("button", { name: /diagram/ })).toHaveLength(1)
    toDiagram()
    expect(scrolled).toHaveBeenLastCalledWith("plant-diagram")
    expect(document.activeElement).toBe(document.body)
    for (const name of ["Hotwell", "Reactor"]) {
      fireEvent.click(part(name))
      toDiagram()
      expect(scrolled).toHaveBeenLastCalledWith("plant-diagram")
      expect(document.activeElement).toBe(part(name))
    }
  })

  it("marks the component that it opens at", () => {
    render(<PlantGuide at="deaerator" onBack={vi.fn()} />)
    expect([...current()]).toEqual([part("Deaerator")])
    expect(marked()).toEqual(["Deaerator"])
  })

  it.each(["pressurizer", "condenser", "feedwater-valve"])("opens at the component %s", (id) => {
    render(<PlantGuide at={id} onBack={vi.fn()} />)
    expect(scrolled.mock.calls).toEqual([[id]])
  })

  // jsdom has no layout: the chapters are put where a scrolled page would have them
  const scrollTo = (tops: readonly number[], at: number, height: number) => {
    const headings = [...shown().querySelectorAll("h2")]
    for (const [index, heading] of headings.entries())
      heading.getBoundingClientRect = () => ({ top: tops[index] }) as DOMRect
    vi.spyOn(window, "scrollY", "get").mockReturnValue(at)
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(height)
    fireEvent.scroll(window)
  }
  const inView = () =>
    chapters()
      .getAllByRole("button")
      .filter((button) => button.getAttribute("aria-current") === "location")
      .map((button) => button.textContent)

  it("marks in the list the chapter in view, and the last one at the end of the page", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    expect(inView()).toEqual(["1. How a PWR works"])
    scrollTo([-500, 100, 900, 2000], 600, 5000)
    expect(inView()).toEqual(["2. The reactor"])
    scrollTo([500, 900, 1800, 2900], 0, 5000)
    expect(inView()).toEqual(["1. How a PWR works"])
    scrollTo([-3000, -2000, -900, 500], 5000 - window.innerHeight, 5000)
    expect(inView()).toEqual(["4. What surprises a new operator"])
    vi.restoreAllMocks()
  })
})

const WORDS = ["no", "one", "two", "three", "four", "five"]
const word = (count: number) => WORDS[count] as string
const capital = (count: number) => word(count).replace(/^./, (letter) => letter.toUpperCase())

// The first value of the list for which this holds
const first = (values: readonly number[], holds: (value: number) => boolean) => values.find(holds) as number
const PERCENTS = Array.from({ length: 101 }, (_, percent) => percent)

describe("the figures of the plant guide", () => {
  const contains = (figures: readonly string[]) => {
    for (const figure of figures) expect(plain(text)).toContain(figure)
  }

  it("has those of the primary loop", () => {
    const cold = () => createPrimaryLoop({ ...PRESETS["cold-shutdown"], pressure: 1 }).switchPump(0, true)
    const pumpsFrom = Number(/below (\d+) bar/.exec(cold() ?? "")?.[1])
    const start = (pressure: number) =>
      createPrimaryLoop({ ...PRESETS["cold-shutdown"], pressure }).switchPump(0, true)
    expect(start(pumpsFrom)).toBeNull()
    // The flow scram is watched above this power
    const armed = LIMITS.flowLowScram.armed as (arming: { power: number }) => boolean
    const atPower = first(PERCENTS, (power) => armed({ power: power + 0.001 }))
    const coolant = createEngine("cold-shutdown").snapshot().coolantAverage
    const block = (pressure: number, temperature: number) =>
      Number(/below (\d+)/.exec(residualHeatRemovalBlock(pressure, temperature) ?? "")?.[1])
    contains([
      `core of this plant gives ${FULL_POWER_MW} MW`,
      `${capital(PUMP_COUNT)} reactor coolant pumps`,
      `that pressure is ${HOT_SETPOINT} bar`,
      `Their heat, ${PUMP_HEAT_MW} MW each`,
      `does not start below ${pumpsFrom} bar`,
      `about ${NATURAL_CIRCULATION * 100} percent`,
      `Above ${atPower} percent power, a flow below ${LIMITS.flowLowScram.at} percent causes a scram`,
      `Below ${LIMITS.levelLowScram.at} percent the reactor scrams`,
      `holds the coolant at ${coolant.toFixed(0)} °C`,
      `takes out up to ${residualHeatRemovalPower(1000, coolant, 0)} MW`,
      `only below ${block(1000, 0)} bar and ${block(0, 1000)} °C`,
      `cannot be pulled out below ${LIMITS.coolantCold.at} °C`,
    ])
  })

  it("has those of the steam side", () => {
    const tenths = Array.from({ length: 200 }, (_, index) => (2800 + index) / 10)
    const warm = first(tenths, (coolant) => {
      const bypass = createBypass(0)
      bypass.sense(coolant)
      return bypass.warmEnough()
    })
    const valves = createSteamValves()
    valves.step(200)
    contains([
      `${capital(PUMP_COUNT)} pumps push the coolant`,
      `setpoint, the value it aims for: ${BYPASS_SETPOINT} bar`,
      `about ${createEngine("hot-standby").snapshot().bypassLimit.toFixed(0)} percent of full power`,
      `when the coolant is below ${warm} °C`,
      `start to open at ${STEAM_RELIEF_OPENS} bar`,
      `in ${word(valves.readout().steamSafetyValvesOpen)} steps, from ${STEAM_PRESSURE_ZONES[1]?.at} bar`,
    ])
  })

  it("has those of the generator", () => {
    const [low, high] = LOAD_SETPOINT_RANGE
    contains([
      `at ${Math.max(...TURBINE_SPEEDS)} rpm`,
      `from ${low} to ${high} percent`,
      `above ${TURBINE_TRIP_SCRAM.abovePower} percent reactor power it scrams`,
    ])
  })

  it("has those of the support systems of the turbine", () => {
    const rpm = Array.from({ length: 31 }, (_, index) => index * 100)
    // The pressures with both switches on or both off, at this speed of the rotor
    const oil = (on: boolean, speed: number) =>
      createTurbineOil({ lubeOilSwitch: on ? "on" : "off", jackingOilPump: on }, undefined, speed).readout()
    const shaftPumpFrom = first(rpm, (speed) => oil(false, speed).lubeOilPressure > 0)
    const jackingUpTo = first(rpm, (speed) => !oil(true, speed + 1).jackingOilPumpRunning)
    const gland = createGlandSteam({ glandSteam: true })
    contains([
      `From ${shaftPumpFrom} rpm the shaft oil pump`,
      `at ${oil(true, 0).jackingOilPressure} bar, and lifts it`,
      `Above ${jackingUpTo} rpm it stops by itself`,
      `turns the rotor slowly, at ${GEAR_SPEED} rpm`,
      `${first(PERCENTS, gland.sealed)} bar in the steam generators`,
    ])
  })

  it("has the output at full load, about a third of the heat", () => {
    const { electricalOutput } = createEngine("power-100").snapshot()
    expect(electricalOutput / FULL_POWER_MW).toBeCloseTo(1 / 3, 1)
    contains([
      `with the reheater steam on, about ${electricalOutput.toFixed(0)}`,
      "about a third at full power",
    ])
  })

  // Seconds for all vacuum pumps to take a condenser full of air down to where the bypass may open
  const pullDown = () => {
    const side = { temperature: 12, steam: 14 }
    // With all pumps off at the start, it is full of air
    const full = createVacuum(Array(VACUUM_PUMP_COUNT).fill("off"), side)
    for (let pump = 0; pump < VACUUM_PUMP_COUNT; pump++) full.switchPump(pump, "on")
    let seconds = 0
    while (side.steam + full.airPressure(12) >= CONDENSER_SHUT_OFF) {
      full.step(60, side)
      seconds += 60
    }
    return seconds
  }

  it("has those of the condenser", () => {
    expect(pullDown() / 3600).toBeCloseTo(1, 0)
    contains([
      `From ${CONDENSER_SHUT_OFF} mbar the bypass valve shuts`,
      `${capital(COOLING_PUMP_COUNT)} pumps send sea water`,
      `${capital(VACUUM_PUMP_COUNT)} electric pumps take it out`,
      "about an hour to make a good vacuum",
      `reaches ${STANDBY_START} mbar`,
    ])
  })

  it("has those of the feedwater", () => {
    const condensate = createCondensatePumps([true])
    const feed = createFeedPumps([true])
    const tenths = Array.from({ length: 300 }, (_, index) => index / 10)
    // The level below which the feed pumps trip
    const trip = first([...tenths].reverse(), (level) => deaeratorLowTrips(level, false)) + 0.1
    // Condensate pumps that full load asks for
    const needed = Math.ceil(FULL_LOAD_STEAM / condensate.capacity())
    expect(feed.capacity() / FULL_LOAD_STEAM).toBeCloseTo(2 / 3, 1)
    contains([
      `${capital(createEngine().snapshot().condensatePumps.length)} pumps send water from the hotwell`,
      `${word(needed)} are needed at full load`,
      `holds ${OUTSIDE_TEMPERATURE} °C at low load`,
      `Below ${trip.toFixed(0)} percent level, the feed pumps stop`,
      `up to ${saturationAt(HIGH_PRESSURE_EXTRACTION).toFixed(0)} °C`,
      `${capital(createEngine().snapshot().feedPumps.length)} large pumps`,
      "about two thirds of the full power flow",
      `at most ${START_UP_FEED_MOST} kg/s`,
    ])
  })
})

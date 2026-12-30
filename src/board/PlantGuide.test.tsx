import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import text from "../../docs/plant/guide.md?raw"
import { BYPASS_SETPOINT, CONDENSER_SHUT_OFF, createBypass } from "../engine/bypass.ts"
import { createCondensatePumps } from "../engine/condensatePumps.ts"
import { COOLING_PUMP_COUNT } from "../engine/condenser.ts"
import { FULL_POWER_MW } from "../engine/core/core.ts"
import { deaeratorTarget } from "../engine/deaerator.ts"
import { createFeedPumps } from "../engine/feedPumps.ts"
import { FULL_LOAD_STEAM, feedwaterTemperature } from "../engine/feedwater.ts"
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
    // All but what the page adds: the plant diagram and the links back to it
    const parts = [...shown().children]
      .filter((part) => !part.matches("#plant-diagram, .to-diagram"))
      .map((part) => part.textContent)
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

  it("opens at its top, and goes to a chapter from the list", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    expect(scrolled.mock.calls).toEqual([["guide"]])
    fireEvent.click(screen.getByRole("button", { name: "3. The components" }))
    expect(scrolled).toHaveBeenLastCalledWith("the-components")
  })

  const part = (name: string) => within(shown()).getByRole("button", { name })
  const current = () => shown().querySelectorAll("[aria-current]")
  // The link back under a heading of the document
  const link = (heading: string) =>
    screen.getByRole("heading", { name: heading }).nextElementSibling as HTMLElement

  it("has the plant diagram at the top of chapter 3", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    const diagram = screen.getByRole("group", { name: "Plant diagram" })
    expect(screen.getByRole("heading", { name: "3. The components" }).nextElementSibling).toContain(diagram)
    expect(current()).toHaveLength(0)
  })

  it.each([
    ["Condenser", "condenser"],
    ["Reactor", "the-reactor"],
  ])("marks %s on a click in the diagram and goes to its text", (name, id) => {
    render(<PlantGuide onBack={vi.fn()} />)
    fireEvent.click(part(name))
    expect(scrolled).toHaveBeenLastCalledWith(id)
    expect([...current()]).toEqual([part(name)])
  })

  it("has a link back to the diagram under every text of it, which marks and focuses the component", () => {
    render(<PlantGuide onBack={vi.fn()} />)
    expect(screen.getAllByRole("button", { name: "Back to the diagram" })).toHaveLength(
      shown().querySelectorAll("h4").length + 1,
    )
    for (const [heading, name] of [
      ["Hotwell", "Hotwell"],
      ["2. The reactor", "Reactor"],
    ] as const) {
      fireEvent.click(link(heading))
      expect(scrolled).toHaveBeenLastCalledWith("plant-diagram")
      expect([...current()]).toEqual([part(name)])
      expect(document.activeElement).toBe(part(name))
    }
  })

  it("marks the component that it opens at", () => {
    render(<PlantGuide at="deaerator" onBack={vi.fn()} />)
    expect([...current()]).toEqual([part("Deaerator")])
  })

  it.each(["pressurizer", "condenser", "feedwater-valve"])("opens at the component %s", (id) => {
    render(<PlantGuide at={id} onBack={vi.fn()} />)
    expect(scrolled.mock.calls).toEqual([[id]])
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
      `holds ${deaeratorTarget(0)} °C at low load`,
      `Below ${trip.toFixed(0)} percent level, the feed pumps stop`,
      `up to ${feedwaterTemperature(FULL_LOAD_STEAM).toFixed(0)} °C`,
      `${capital(createEngine().snapshot().feedPumps.length)} large pumps`,
      "about two thirds of the full power flow",
      `at most ${START_UP_FEED_MOST} kg/s`,
    ])
  })
})

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ALARMS, createEngine } from "../engine/index.ts"
import type { AlarmId, AlarmState, Snapshot } from "../engine/index.ts"
import { Board } from "./Board.tsx"

const snapshot: Snapshot = {
  ...createEngine().snapshot(),
  alarms: [],
  power: 99.6,
  fuel: 851.2,
  hotLeg: 325.3,
  coldLeg: 290.2,
  deltaT: 35.14,
  pressure: 155.1,
  pressurizerLevel: 25.2,
  steamGeneratorLevel: 100,
  flow: 100,
  marginToBoiling: 19.6,
  pumps: [true, true, true, false],
  residualHeatRemoval: false,
  steamPressure: 70.04,
  steamFlow: 1890.4,
  bypassOpening: 26.4,
  condenserPressure: 25.4,
  hotwellLevel: 49.96,
  tankContent: 1234.4,
  coolingWaterPumps: [true, false],
  vacuumPumps: [false, true],
  condensatePumps: [true, false, false],
  feedPumps: [true, false],
  makeupSwitch: "shut",
  makeupFlow: 0,
  rejectSwitch: "shut",
  rejectFlow: 0,
  deaeratorTemperature: 105.04,
}

const PRIMARY = "#primary-overview"
const SECONDARY = "#secondary-overview"
const LOOPS = [1, 2, 3, 4]
const STEAM_GENERATORS = LOOPS.map((loop) => `Steam generator ${loop}`)

// The lamps of each diagram
const LAMPS = {
  [PRIMARY]: [
    "Reactor",
    "Pressurizer",
    "Reactor coolant pumps",
    "Residual heat removal",
    ...STEAM_GENERATORS,
  ],
  [SECONDARY]: [
    "Steam generators",
    "Bypass valve",
    "Turbine",
    "Condenser",
    "Hotwell",
    "Deaerator",
    "Feed pumps",
  ],
}

const show = (page: string, overrides: Partial<Snapshot> = {}) => {
  window.location.hash = page
  return render(<Board snapshot={{ ...snapshot, ...overrides }} send={vi.fn()} />)
}
const alarms = (...list: [AlarmId, AlarmState][]) => list.map(([id, state]) => ({ id, state }))
const lamp = (part: string, state: string) =>
  screen.queryByRole("img", { name: `${part} alarm: ${state}` }) !== null
// The words of the diagram, without those of the header
const diagram = () => within(document.querySelector("svg.mimic") as HTMLElement)
const value = (name: string) => screen.getByRole("group", { name }).textContent

async function follow(link: string) {
  // jsdom does not follow SVG links, so the test goes to the address the link holds
  window.location.hash = screen.getByRole("link", { name: link }).getAttribute("href") ?? ""
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  return screen.getByRole("heading", { level: 1 }).textContent
}

afterEach(cleanup)

// Which way the triangle of a pump points, from its tip against the middle of its circle
const points = (name: string) => {
  const pump = screen.getByRole("link", { name })
  const middle = Number(pump.querySelector("circle")?.getAttribute("cx"))
  const tip = Number(pump.querySelector(".impeller")?.getAttribute("d")?.slice(1).split(" ")[0])
  return tip > middle ? "right" : "left"
}

describe("primary overview", () => {
  it("shows live values of the plant", () => {
    show(PRIMARY)
    for (const [name, text] of [
      ["Power", "Power99.6 %"],
      ["Fuel", "Fuel851 °C"],
      ["Primary pressure", "Pressure155 bar"],
      ["Pressurizer level", "Level25 %"],
      ["Margin to boiling", "Margin to boiling20 K"],
      ["Hot legs", "Hot legs325 °C"],
      ["Cold legs", "Cold legs290 °C"],
      ["Delta T", "Delta T35.1 K"],
      ["Coolant flow", "Coolant flow100 %"],
      ["Residual heat removal state", "Out of service"],
      ...LOOPS.map((loop) => [`Steam generator ${loop} steam pressure`, "Steam pressure70.0 bar"]),
      ...LOOPS.map((loop) => [`Steam generator ${loop} level`, "Level100.0 %"]),
    ] as [string, string][])
      expect(value(name)).toBe(text)
    cleanup()
    show(PRIMARY, { residualHeatRemoval: true })
    expect(value("Residual heat removal state")).toBe("In service")
  })

  it("leaves out the coolant average and what is on the secondary side", () => {
    show(PRIMARY)
    expect(diagram().queryByText(/coolant average|feedwater|condenser|turbine/i)).toBeNull()
  })

  it("shows a margin to boiling just below zero without a minus sign", () => {
    show(PRIMARY, { marginToBoiling: -0.2 })
    expect(value("Margin to boiling")).toBe("Margin to boiling0 K")
  })

  it("shows of each reactor coolant pump whether it runs", () => {
    show(PRIMARY)
    for (const [loop, state] of [
      [1, "running"],
      [2, "running"],
      [3, "running"],
      [4, "off"],
    ] as const) {
      const link = screen.getByRole("link", { name: `Reactor coolant pump ${loop}: ${state}` })
      expect(link.querySelector(".pump")?.classList.contains("running")).toBe(state === "running")
      // Along the cold leg towards the reactor, which is in the middle
      expect(points(`Reactor coolant pump ${loop}: ${state}`)).toBe(loop < 3 ? "right" : "left")
    }
  })
})

describe("secondary overview", () => {
  it("shows live values of the plant", () => {
    show(SECONDARY)
    for (const [name, text] of [
      ["Steam pressure", "Steam pressure70.0 bar"],
      ["Steam flow", "Steam flow1890 kg/s"],
      ["Reactor power", "Reactor power99.6 %"],
      ["Bypass valve", "Bypass valve26 %"],
    ] as const)
      expect(value(name)).toBe(text)
  })

  it("has readouts only for what the plant is steered on", () => {
    show(SECONDARY)
    const names = diagram()
      .getAllByRole("group")
      .map((group) => group.getAttribute("aria-label"))
    expect(names.sort()).toEqual([
      "Bypass valve",
      "Difference to reference temperature",
      "Electrical output",
      "Feedwater flow",
      "Reactor power",
      "Steam flow",
      "Steam pressure",
      "Turbine load",
      "Turbine speed",
      "Turbine valve",
    ])
    expect(diagram().queryByText(/separator|reheater steam|^from |^to /i)).toBeNull()
  })

  it.each([
    ["Steam generators", "Steam generator level: 40 %", { steamGeneratorLevel: 40 }],
    ["Deaerator", "Deaerator level: 40 %", { deaeratorLevel: 40 }],
    ["Hotwell", "Hotwell level: 40 %", { hotwellLevel: 40 }],
    ["Storage tank", "Storage tank content: 680 m³", { tankContent: 680 }],
  ] as const)("has the water of the %s and the pointer of its strip at the level", (part, name, level) => {
    show(SECONDARY, level)
    const strip = screen.getByRole("img", { name })
    const bar = strip.querySelector(".scale-bar")
    const [top, height] = ["y", "height"].map((side) => Number(bar?.getAttribute(side))) as [number, number]
    const water = Number(screen.getByRole("link", { name: part }).querySelector(".water")?.getAttribute("y"))
    expect(water).toBeCloseTo(top + 0.6 * height, 6)
    const pointer = strip.querySelector(".pointer")?.getAttribute("d")?.split(" ")[1]
    expect(Number(pointer)).toBeCloseTo(water, 6)
  })

  it.each([-5, 0, 100, 130])("keeps the water in the vessel at a level of %i %", (hotwellLevel) => {
    show(SECONDARY, { hotwellLevel })
    const water = Number(
      screen.getByRole("link", { name: "Hotwell" }).querySelector(".water")?.getAttribute("y"),
    )
    expect(water).toBe(hotwellLevel > 50 ? 432 : 506)
  })

  it("keeps the tubes of the steam generators under water at the lowest level", () => {
    show(SECONDARY, { steamGeneratorLevel: 0 })
    const part = screen.getByRole("link", { name: "Steam generators" })
    const water = Number(part.querySelector(".water")?.getAttribute("y"))
    const tops = [...part.querySelectorAll(".tube")].map((tube) =>
      Number(tube.getAttribute("d")?.split(" ").pop()),
    )
    expect(tops).toHaveLength(6)
    // Below, with room for half the width of a tube
    for (const top of tops) expect(top - 3).toBeGreaterThan(water)
  })

  it.each([
    [/^Steam generator level/, 60],
    [/^Deaerator level/, 50],
    [/^Hotwell level/, 50],
  ])("has the green line of %s at %i %%", (name, target) => {
    show(SECONDARY, { programmedLevel: 60 })
    const strip = screen.getByRole("img", { name })
    const bar = strip.querySelector(".scale-bar")
    const [top, height] = ["y", "height"].map((side) => Number(bar?.getAttribute(side))) as [number, number]
    const line = Number(strip.querySelector(".target")?.getAttribute("d")?.split(" ")[1])
    expect(line).toBeCloseTo(top + (1 - target / 100) * height, 6)
    const [left, width] = ["x", "width"].map((side) => bar?.getAttribute(side))
    expect(strip.querySelector(".target")?.getAttribute("d")).toMatch(new RegExp(`^M${left} .* h${width}$`))
  })

  it("has the green line of the condenser pressure at its design value, and none on the storage tank", () => {
    show(SECONDARY)
    const bar = screen.getByRole("img", { name: /^Condenser pressure/ })
    const scale = bar.querySelector(".scale-bar")
    const [left, width] = ["x", "width"].map((side) => Number(scale?.getAttribute(side))) as [number, number]
    const line = Number(bar.querySelector(".target")?.getAttribute("d")?.slice(1).split(" ")[0])
    expect(line).toBeCloseTo(left + (Math.log10(4.3) / 2) * width, 6)
    const [top, height] = ["y", "height"].map((side) => scale?.getAttribute(side))
    expect(bar.querySelector(".target")?.getAttribute("d")).toMatch(new RegExp(` ${top} v${height}$`))
    expect(screen.getByRole("img", { name: /tank/i }).querySelector(".target")).toBeNull()
  })

  it("marks on the strips from where a level warns, trips or scrams, red over yellow", () => {
    show(SECONDARY)
    const zones = (name: RegExp) => {
      const strip = screen.getByRole("img", { name })
      const bar = strip.querySelector(".scale-bar")
      const [top, height] = ["y", "height"].map((side) => Number(bar?.getAttribute(side))) as [number, number]
      const percent = (y: number) => Math.round((1000 * (top + height - y)) / height) / 10
      return [...strip.querySelectorAll(".alarm, .scram")].map((zone) => {
        const y = Number(zone.getAttribute("y"))
        return [zone.getAttribute("class"), percent(y + Number(zone.getAttribute("height"))), percent(y)]
      })
    }
    expect(zones(/^Steam generator level/)).toEqual([
      ["alarm", 0, 25],
      ["alarm", 60, 100],
      ["scram", 0, 11.5],
      ["scram", 69, 100],
    ])
    expect(zones(/^Deaerator level/)).toEqual([
      ["alarm", 0, 30],
      ["alarm", 70, 100],
      ["scram", 0, 10],
    ])
    expect(zones(/^Hotwell level/)).toEqual([
      ["alarm", 0, 30],
      ["alarm", 70, 100],
    ])
    expect(zones(/^Storage tank content/)).toEqual([["alarm", 0, 53]])
  })

  it.each([
    [5, 0],
    [100, 0.5],
    [1000, 1],
    [1013, 1],
  ])("has the pointer of the condenser pressure for %i mbar on its scale", (condenserPressure, part) => {
    show(SECONDARY, { condenserPressure })
    const bar = screen.getByRole("img", { name: `Condenser pressure: ${condenserPressure} mbar` })
    const scale = bar.querySelector(".scale-bar")
    const [left, width] = ["x", "width"].map((side) => Number(scale?.getAttribute(side))) as [number, number]
    const pointer = Number(bar.querySelector(".pointer")?.getAttribute("d")?.slice(1).split(" ")[0])
    expect(pointer).toBeCloseTo(left + part * width, 6)
    // Yellow from the warning and red from the shut-off of the bypass, both to the end
    const zones = [...bar.querySelectorAll(".alarm, .scram")]
    expect(zones.map((zone) => zone.getAttribute("class"))).toEqual(["alarm", "scram"])
    for (const zone of zones)
      expect(Number(zone.getAttribute("x")) + Number(zone.getAttribute("width"))).toBeCloseTo(left + width, 6)
  })

  it.each([
    [306.1, 309, "-2.9 K"],
    [311.9, 309, "+2.9 K"],
    [308.99, 309, "0.0 K"],
    [50, 291.7, "-241.7 K"],
  ])("reads the coolant at %f °C against %f °C as %s", (coolantAverage, referenceTemperature, reads) => {
    show(SECONDARY, { coolantAverage, referenceTemperature })
    expect(value("Difference to reference temperature")).toBe(`Off reference${reads}`)
    expect(screen.getByRole("link", { name: "Off reference" }).getAttribute("href")).toBe("#generator")
  })

  // The engine decides, which watches it with the breaker closed and the bypass shut only
  it.each([
    ["no warning", [], false],
    ["a new warning", [["off-programme", "new"]], true],
    ["an acknowledged warning", [["off-programme", "acknowledged"]], true],
    ["a warning that cleared", [["off-programme", "cleared"]], false],
    ["another warning", [["coolant-cold", "new"]], false],
  ] as [string, [AlarmId, AlarmState][], boolean][])(
    "has a coolant far off its reference yellow with %s: %s",
    (_, list, yellow) => {
      show(SECONDARY, { coolantAverage: 300, referenceTemperature: 309, alarms: alarms(...list) })
      const readout = screen.getByRole("group", { name: "Difference to reference temperature" })
      expect(readout.classList.contains("warning")).toBe(yellow)
    },
  )

  it("reads the turbine speed", () => {
    show(SECONDARY, { rotorSpeed: 5 })
    expect(value("Turbine speed")).toBe("Turbine speed5 rpm")
  })

  it("opens the turbine page from the reheater", () => {
    show(SECONDARY)
    const link = screen.getByRole("link", { name: "Reheater" })
    expect(link.getAttribute("href")).toBe("#turbine")
    expect(link.querySelector(".name")?.textContent).toBe("Reheater")
  })

  it.each([
    [false, "open", 0, "0 MWe", 1.04, "1.0 %"],
    [true, "closed", 865.6, "866 MWe", 60, "60.0 %"],
  ])(
    "shows the generator, breaker closed %s, and opens its page",
    (breakerClosed, reads, mw, written, turbineLoad, load) => {
      show(SECONDARY, { breakerClosed, electricalOutput: mw, turbineLoad })
      const link = screen.getByRole("link", { name: "Generator" })
      expect(link.getAttribute("href")).toBe("#generator")
      const breaker = screen.getByRole("link", { name: `Generator breaker: ${reads}` })
      expect(breaker.getAttribute("href")).toBe("#generator")
      expect(breaker.querySelector(".breaker")?.classList.contains("closed")).toBe(breakerClosed)
      // The blade ends at the height it starts at, or is lifted
      const [start, end] = breakerClosed ? [110, 110] : [110, 86]
      const blade = breaker.querySelector(".blade")?.getAttribute("d")
      expect(blade).toBe(breakerClosed ? `M1303 ${start} H1362` : `M1303 ${start} L1356 ${end}`)
      expect(value("Electrical output")).toBe(`Electrical output${written}`)
      expect(value("Turbine load")).toBe(`Turbine load${load}`)
    },
  )

  it.each([
    ["shut", 0],
    ["open", 40],
    ["open", 100],
  ])("shows the isolation valve %s at %i %, and opens steam generation from it", (state, opening) => {
    show(SECONDARY, { isolationValveOpening: opening })
    const link = screen.getByRole("link", { name: `Isolation valve: ${state}` })
    expect(link.getAttribute("href")).toBe("#steam-generation")
    expect(link.querySelector(".valve")?.classList.contains("open")).toBe(state === "open")
    expect(link.textContent).toBe("Isolation valve")
  })

  it.each([
    ["shut", 0, "0.0 %"],
    ["open", 1.08, "1.1 %"],
    ["open", 100, "100.0 %"],
  ])("shows the turbine valve %s at %f %, and opens the turbine page from it", (state, opening, reads) => {
    show(SECONDARY, { turbineValveOpening: opening })
    const link = screen.getByRole("link", { name: `Turbine valve: ${state}` })
    expect(link.getAttribute("href")).toBe("#turbine")
    expect(link.querySelector(".valve")?.classList.contains("open")).toBe(state === "open")
    expect(value("Turbine valve")).toBe(`Turbine valve${reads}`)
  })

  it.each([
    [true, "Tripped"],
    [false, "Reset"],
  ])("shows the turbine trip on its lamp, tripped %s", (turbineTripped, reads) => {
    show(SECONDARY, { turbineTripped })
    const lamp = screen.getByRole("status", { name: "Turbine trip lamp" })
    expect(lamp.textContent).toBe(`Turbine trip${reads}`)
    expect(lamp.classList.contains("lit")).toBe(turbineTripped)
  })

  it.each(["High pressure turbine", "Low pressure turbine"])("opens the turbine page from the %s", (name) => {
    show(SECONDARY)
    const link = screen.getByRole("link", { name })
    expect(link.getAttribute("href")).toBe("#turbine")
    expect(link.textContent).not.toContain("Not installed yet")
  })

  it.each([
    ["off", []],
    ["new", [{ id: "lube-oil-low", state: "new" }]],
  ] as const)("shows the turbine warnings on one lamp: %s", (state, alarms) => {
    show(SECONDARY, { alarms })
    expect(screen.getByRole("img", { name: `Turbine alarm: ${state}` })).toBeTruthy()
  })

  it("has the feed pumps, the start-up feed pump and the feedwater valve with the flow", () => {
    show(SECONDARY, {
      feedPumps: [true, false],
      startUpFeedPump: false,
      feedwaterValveOpening: 6.94,
      feedwaterFlow: 158.6,
    })
    const pump = (name: string) => screen.getByRole("link", { name }).querySelector(".pump")
    const circle = (name: string) => pump(name)?.querySelector("circle")
    const at = (name: string) => [circle(name)?.getAttribute("cx"), circle(name)?.getAttribute("cy")]
    expect(at("Feed pump 1: running")).toEqual(["470", "480"])
    expect(at("Feed pump 2: off")).toEqual(["500", "480"])
    expect(at("Start-up feed pump: off")).toEqual(["545", "612"])
    expect(pump("Feed pump 1: running")?.classList).toContain("running")
    expect(pump("Start-up feed pump: off")?.classList).not.toContain("running")
    expect(document.querySelector('path[d="M1365 560 V612 H95 V530"]')).not.toBeNull()
    const valve = screen.getByRole("link", { name: "Feedwater valve: open" }).querySelector(".valve")
    expect(valve?.getAttribute("d")?.startsWith("M250 480 ")).toBe(true)
    expect(value("Feedwater flow")).toBe("Feedwater flow159 kg/s")
  })

  it("shows by colour which valves and pumps are open or running", () => {
    const open = (name: string) =>
      screen.getByRole("link", { name }).querySelector(".valve, .pump")?.classList
    show(SECONDARY, { bypassOpening: 0 })
    for (const valve of ["Steam relief", "Steam safety", "Bypass", "Makeup", "Reject"])
      expect(open(`${valve} valve: shut`)).not.toContain("open")
    expect(open("Cooling water pump 1: running")).toContain("running")
    expect(open("Cooling water pump 2: off")).not.toContain("running")
    expect(open("Vacuum pump 2: running")).toContain("running")
    expect(open("Condensate pump 1: running")).toContain("running")
    for (const pump of [2, 3]) expect(open(`Condensate pump ${pump}: off`)).not.toContain("running")
    cleanup()
    show(SECONDARY, {
      steamReliefValveOpening: 0.2,
      steamSafetyValvesOpen: 2,
      makeupSwitch: "open",
      rejectSwitch: "auto",
      rejectFlow: 12,
    })
    for (const valve of ["Steam relief", "Steam safety", "Bypass", "Makeup", "Reject"])
      expect(open(`${valve} valve: open`)).toContain("open")
  })

  it("has a plume on the steam relief and safety valve while open", () => {
    const plume = (name: string) => screen.getByRole("link", { name }).querySelector(".plume")
    show(SECONDARY, { steamReliefValveOpening: 12, steamSafetyValvesOpen: 0 })
    expect(plume("Steam relief valve: open")).not.toBeNull()
    expect(plume("Steam safety valve: shut")).toBeNull()
    cleanup()
    show(SECONDARY, { steamReliefValveOpening: 0, steamSafetyValvesOpen: 1 })
    expect(plume("Steam relief valve: shut")).toBeNull()
    expect(plume("Steam safety valve: open")).not.toBeNull()
  })

  it("points each pump the way its water flows", () => {
    show(SECONDARY)
    for (const [name, to] of [
      ["Condensate pump 1: running", "left"],
      ["Feed pump 1: running", "left"],
      ["Start-up feed pump: off", "left"],
      ["Cooling water pump 1: running", "left"],
      ["Vacuum pump 1: off", "right"],
    ] as const)
      expect(points(name), name).toBe(to)
  })

  it("opens a hotwell valve shown by its flow in automatic", () => {
    show(SECONDARY, { makeupSwitch: "auto", makeupFlow: 3 })
    expect(screen.getByRole("link", { name: "Makeup valve: open" })).toBeTruthy()
  })
})

describe("both overviews", () => {
  it.each([
    [PRIMARY, "Reactor", "Reactor"],
    [PRIMARY, "Pressurizer", "Primary loop"],
    [PRIMARY, "Residual heat removal", "Primary loop"],
    [PRIMARY, "Reactor coolant pump 1: running", "Primary loop"],
    [PRIMARY, "Reactor coolant pump 4: off", "Primary loop"],
    ...STEAM_GENERATORS.map((name) => [PRIMARY, name, "Primary loop"]),
    [SECONDARY, "Steam generators", "Steam generation"],
    [SECONDARY, "Steam relief valve: shut", "Steam generation"],
    [SECONDARY, "Steam safety valve: shut", "Steam generation"],
    [SECONDARY, "Bypass valve: open", "Steam generation"],
    [SECONDARY, "Condenser", "Secondary loop"],
    [SECONDARY, "Hotwell", "Secondary loop"],
    [SECONDARY, "Storage tank", "Secondary loop"],
    [SECONDARY, "Makeup valve: shut", "Secondary loop"],
    [SECONDARY, "Reject valve: shut", "Secondary loop"],
    [SECONDARY, "Cooling water pumps", "Secondary loop"],
    [SECONDARY, "Vacuum pumps", "Secondary loop"],
    [SECONDARY, "Condensate pump 1: running", "Secondary loop"],
    [SECONDARY, "Condensate pump 3: off", "Secondary loop"],
    [SECONDARY, "Deaerator", "Secondary loop"],
    [SECONDARY, "Deaerator valve: shut", "Secondary loop"],
    [SECONDARY, "High pressure heater", "Secondary loop"],
    [SECONDARY, "Feed pump 1: running", "Secondary loop"],
    [SECONDARY, "Feed pump 2: off", "Secondary loop"],
    [SECONDARY, "Start-up feed pump: off", "Steam generation"],
    [SECONDARY, "Feedwater valve: shut", "Steam generation"],
  ] as [string, string, string][])("on %s the part %s opens %s", async (page, part, heading) => {
    show(page)
    expect(await follow(part)).toBe(heading)
  })

  it.each([
    [PRIMARY, ["Reactor", "Pressurizer", "Residual heat removal", ...STEAM_GENERATORS]],
    [
      SECONDARY,
      [
        "Steam generators",
        "High pressure turbine",
        "Low pressure turbine",
        "Reheater",
        "Generator",
        "Condenser",
        "Hotwell",
        "Storage tank",
        "Deaerator",
        "High pressure heater",
        "Low pressure heater",
      ],
    ],
  ] as [string, string[]][])("has on each component of %s the key that opens its page", (page, parts) => {
    show(page)
    // Seen only: the links keep their names
    const keyed = [...document.querySelectorAll(".mimic .part-key")]
    expect(keyed.map((key) => key.closest("a")?.getAttribute("aria-label")).sort()).toEqual([...parts].sort())
    expect(keyed.every((key) => key.getAttribute("aria-hidden") === "true")).toBe(true)
    const keys = parts.map((name) => {
      const link = screen.getByRole("link", { name })
      return [link.querySelector(".part-key")?.textContent ?? "", link.getAttribute("href")] as const
    })
    for (const [key, address] of keys) {
      window.location.hash = page
      fireEvent.keyDown(window, { key })
      expect(window.location.hash).toBe(address)
    }
  })

  it.each([PRIMARY, SECONDARY] as const)("has every lamp off without alarms on %s", (page) => {
    show(page)
    for (const part of LAMPS[page]) expect(lamp(part, "off")).toBe(true)
    expect(screen.getAllByRole("img", { name: / alarm: / })).toHaveLength(LAMPS[page].length)
  })

  it.each([
    ["scram", ["Reactor"]],
    ["short-period", ["Reactor"]],
    ["coolant-cold", ["Reactor"]],
    ["power-high", ["Reactor"]],
    ["startup-scram-near", ["Reactor"]],
    ["count-rate-rising", ["Reactor"]],
    ["cold-margin-low", ["Reactor"]],
    ["delta-t-high", ["Reactor"]],
    ["margin-low", ["Reactor"]],
    ["pressurizer-valve-open", ["Pressurizer"]],
    ["pressure-low", ["Pressurizer"]],
    ["pressure-high", ["Pressurizer"]],
    ["flow-low", ["Reactor coolant pumps"]],
    ["rhr-on", ["Residual heat removal"]],
    ["steam-relief-open", [...STEAM_GENERATORS, "Steam generators"]],
    ["steam-safety-open", [...STEAM_GENERATORS, "Steam generators"]],
    ["steam-generator-low", [...STEAM_GENERATORS, "Steam generators"]],
    ["steam-generator-high", [...STEAM_GENERATORS, "Steam generators"]],
    ["bypass-near-limit", ["Bypass valve"]],
    ["bypass-at-limit", ["Bypass valve"]],
    ["condenser-pressure-high", ["Condenser"]],
    ["hotwell-low", ["Hotwell"]],
    ["hotwell-high", ["Hotwell"]],
    ["tank-low", ["Hotwell"]],
    ["deaerator-low", ["Deaerator"]],
    ["deaerator-high", ["Deaerator"]],
    ["feed-pumps-tripped", ["Feed pumps"]],
  ] as [AlarmId, string[]][])("lights the lamps of the alarm %s and no other", (id, parts) => {
    for (const state of ["new", "acknowledged", "cleared"] as const)
      for (const page of [PRIMARY, SECONDARY] as const) {
        show(page, { alarms: alarms([id, state]) })
        for (const part of LAMPS[page]) expect(lamp(part, parts.includes(part) ? state : "off")).toBe(true)
        cleanup()
      }
  })

  it("has a lamp for every alarm of the engine on one of the two", () => {
    for (const { id } of ALARMS) {
      const lit = [PRIMARY, SECONDARY].flatMap((page) => {
        const { unmount } = show(page, { alarms: alarms([id, "new"]) })
        const found = screen.queryAllByRole("img", { name: / alarm: new/ })
        unmount()
        return found
      })
      expect(lit.length, id).toBeGreaterThan(0)
    }
  })

  it("lights the lamps of the bypass yellow", () => {
    show(SECONDARY, { alarms: alarms(["bypass-at-limit", "new"]) })
    expect(screen.getByRole("img", { name: "Bypass valve alarm: new" }).classList).not.toContain("critical")
  })

  it("shows the most urgent of a part's alarms", () => {
    show(PRIMARY, { alarms: alarms(["scram", "acknowledged"], ["short-period", "cleared"]) })
    expect(lamp("Reactor", "cleared")).toBe(true)
    cleanup()
    show(PRIMARY, { alarms: alarms(["scram", "cleared"], ["short-period", "new"]) })
    expect(lamp("Reactor", "new")).toBe(true)
  })
})

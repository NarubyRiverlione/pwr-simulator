import { act, cleanup, render, screen, within } from "@testing-library/react"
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
      ["Steam generator level", "Level100.0 %"],
      ["Reactor power", "Reactor power99.6 %"],
      ["Bypass valve", "Bypass valve26 %"],
      ["Condenser pressure", "Pressure25 mbar"],
      ["Hotwell level", "Level50.0 %"],
      ["Storage tank content", "Content1234 m³"],
      ["Deaerator level", "Level50.0 %"],
      ["Deaerator temperature", "Temperature105.0 °C"],
    ] as const)
      expect(value(name)).toBe(text)
  })

  it("reads the turbine speed", () => {
    show(SECONDARY, { rotorSpeed: 5 })
    expect(value("Turbine speed")).toBe("Turbine speed5 rpm")
  })

  it("opens the turbine page from the reheater", () => {
    show(SECONDARY)
    const link = screen.getByRole("link", { name: "Reheater" })
    expect(link.getAttribute("href")).toBe("#turbine")
    expect(link.textContent).toBe("Reheater")
  })

  it("takes the reheater's steam from between the isolation valve and the turbine valve", () => {
    show(SECONDARY)
    // Where a part's valve is, and where a pipe starts and ends
    const valve = (name: string) => {
      const d = screen.getByRole("link", { name }).querySelector(".valve")?.getAttribute("d") ?? ""
      const [x = 0, y = 0] = d.slice(1).split(" ").map(Number)
      return { x, y }
    }
    const ends = (d: string) => {
      let [x, y] = [0, 0]
      const start = d.slice(1).split(" ").map(Number)
      for (const [, command, values] of d.matchAll(/([MHVA])([\d\s.]+)/g)) {
        const numbers = (values ?? "").trim().split(" ").map(Number)
        if (command === "H") x = numbers[0] ?? x
        else if (command === "V") y = numbers[0] ?? y
        else [x = x, y = y] = numbers.slice(-2)
      }
      return { from: { x: start[0] ?? 0, y: start[1] ?? 0 }, to: { x, y } }
    }
    const body = screen.getByRole("link", { name: "Reheater" }).querySelector(".body")
    const [left = 0, top = 0, width = 0, height = 0] = ["x", "y", "width", "height"].map((side) =>
      Number(body?.getAttribute(side)),
    )
    const supplies = [...document.querySelectorAll("path.pipe.steam")]
      .map((pipe) => ends(pipe.getAttribute("d") ?? ""))
      .filter(({ to }) => to.x > left && to.x < left + width && to.y === top + height)
    expect(supplies).toHaveLength(1)
    const [isolation, turbine] = [valve("Isolation valve: shut"), valve("Turbine valve: shut")]
    expect(supplies[0]?.from.y).toBe(isolation.y)
    expect(supplies[0]?.from.x).toBeGreaterThan(isolation.x)
    expect(supplies[0]?.from.x).toBeLessThan(turbine.x)
  })

  it("shows the outlet temperatures of the heaters, the separator and the reheater", () => {
    show(SECONDARY, {
      lowPressureHeaterTemperature: 143.62,
      feedwaterTemperature: 227.14,
      lowPressureInletTemperature: 263.2,
      separatorOutletTemperature: 189.8,
    })
    expect(value("Separator outlet temperature")).toBe("Outlet190 °C")
    expect(value("Low pressure heater outlet temperature")).toBe("143.6 °C")
    expect(value("High pressure heater outlet temperature")).toBe("227.1 °C")
    expect(value("Reheater outlet temperature")).toBe("Outlet263 °C")
  })

  it("has no separator or reheater temperature without steam to the turbine", () => {
    show(SECONDARY, { separatorOutletTemperature: null, lowPressureInletTemperature: null })
    expect(value("Separator outlet temperature")).toBe("Outlet--- °C")
    expect(value("Reheater outlet temperature")).toBe("Outlet--- °C")
  })

  it.each([
    ["shut", false],
    ["open", true],
  ])("shows the reheater steam valve %s, green when on, and opens the turbine page from it", (state, on) => {
    show(SECONDARY, { reheaterSteam: on })
    const link = screen.getByRole("link", { name: `Reheater steam valve: ${state}` })
    expect(link.getAttribute("href")).toBe("#turbine")
    expect(link.querySelector(".valve")?.classList.contains("open")).toBe(on)
  })

  it("names the other end of each extraction and of the separator drain", () => {
    show(SECONDARY)
    const diagram = screen.getByTitle("Secondary side of the plant").parentElement as HTMLElement
    const named = [...diagram.querySelectorAll("text")].map((text) => text.textContent)
    expect(named.filter((text) => text?.startsWith("from "))).toEqual([
      "from HP turbine",
      "from HP turbine",
      "from LP turbine",
    ])
    expect(named).toContain("to deaerator")
    expect(diagram.querySelectorAll("[marker-end]")).toHaveLength(4)
  })

  it.each([
    [false, "Open", 0, "0 MWe", 1.04, "1.0 %"],
    [true, "Closed", 865.6, "866 MWe", 60, "60.0 %"],
  ])(
    "shows the generator, breaker closed %s, and opens its page",
    (breakerClosed, reads, mw, written, turbineLoad, load) => {
      show(SECONDARY, { breakerClosed, electricalOutput: mw, turbineLoad })
      const link = screen.getByRole("link", { name: "Generator" })
      expect(link.getAttribute("href")).toBe("#generator")
      const lamp = screen.getByRole("status", { name: "Generator breaker lamp" })
      expect(lamp.textContent).toBe(`Generator breaker${reads}`)
      expect(lamp.classList.contains("lit")).toBe(breakerClosed)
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

  it("has the feed pumps, the start-up feed pump and the feedwater valve with its flow and opening", () => {
    show(SECONDARY, {
      feedPumps: [true, false],
      startUpFeedPump: false,
      feedwaterValveOpening: 6.94,
      feedwaterFlow: 158.6,
    })
    const pump = (name: string) => screen.getByRole("link", { name }).querySelector(".pump")
    const circle = (name: string) => pump(name)?.querySelector("circle")
    const at = (name: string) => [circle(name)?.getAttribute("cx"), circle(name)?.getAttribute("cy")]
    expect(at("Feed pump 1: running")).toEqual(["500", "494"])
    expect(at("Feed pump 2: off")).toEqual(["530", "494"])
    expect(at("Start-up feed pump: off")).toEqual(["545", "562"])
    expect(pump("Feed pump 1: running")?.classList).toContain("running")
    expect(pump("Start-up feed pump: off")?.classList).not.toContain("running")
    expect(document.querySelector('path[d="M1360 485 V562 H60 V465"]')).not.toBeNull()
    const valve = screen.getByRole("link", { name: "Feedwater valve: open" }).querySelector(".valve")
    expect(valve?.getAttribute("d")?.startsWith("M270 494 ")).toBe(true)
    // The feedwater flow is read once, between the two feedwater lines, and the opening of the valve above the main one
    const values = (name: string) =>
      diagram()
        .getAllByRole("group", { name })
        .map((value) => {
          const screenAt = value.querySelector(".screen")
          const readout = value.querySelector(".readout")?.textContent
          return [screenAt?.getAttribute("x"), screenAt?.getAttribute("y"), readout]
        })
    expect(values("Feedwater flow")).toEqual([["212.5", "528", "159 kg/s"]])
    expect(values("Feedwater valve")).toEqual([["212.5", "425", "6.9 %"]])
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

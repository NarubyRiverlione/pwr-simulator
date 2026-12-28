import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { act } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { bypassFlow, createBypass } from "../engine/bypass.ts"
import { COOLING_WATER_FLOW } from "../engine/condenser.ts"
import { countRateAt, FULL_POWER_MW } from "../engine/core/core.ts"
import { deaeratorTarget } from "../engine/deaerator.ts"
import { feedwaterEnthalpy } from "../engine/feedwater.ts"
import { createEngine } from "../engine/index.ts"
import { flowTarget, PUMP_COUNT, PUMP_HEAT_MW } from "../engine/loop.ts"
import { PRESETS } from "../engine/presets.ts"
import { pressureSetpoint } from "../engine/pressureControl.ts"
import { createPrimaryLoop } from "../engine/primary.ts"
import { LIMITS } from "../engine/protection/limits.ts"
import type { Arming, Gauge, Limit } from "../engine/protection/limits.ts"
import { SCRAMS } from "../engine/protection/scrams.ts"
import type { Scram } from "../engine/protection/scrams.ts"
import { residualHeatRemovalPower } from "../engine/rhr.ts"
import { atPressure } from "../engine/saturation.ts"
import { Board } from "./Board.tsx"

const snapshot = createEngine().snapshot()
const send = vi.fn()

const STARTUP = "Reference card: startup rate"
const BORON = "Reference card: boron dosing"
const BYPASS = "Reference card: bypass limit"
const HEAT_UP = "Reference card: heat-up"
const SCRAM_LIMITS = "Reference card: scram and block limits"

// % of full power the bypass takes at this opening, 0 to 1, and steam pressure in bar
const takes = (opening: number, pressure: number) => {
  const flow = bypassFlow(opening, pressure)
  return (flow * (atPressure(pressure).steamEnthalpy - feedwaterEnthalpy(flow))) / (FULL_POWER_MW * 10)
}
const PRESSURES = [76.3, 60, 40, 20, 10]

const UNITS: Record<Gauge, string> = {
  countRate: "counts/s",
  intermediateRange: "% power",
  power: "% power",
  period: "s",
  pressure: "bar",
  flow: "%",
  marginToBoiling: "K",
  deltaT: "K",
  steamGeneratorLevel: "%",
  coolantAverage: "°C",
}
// As the card writes numbers: thousands apart by a space, one decimal at most
const figure = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 1 }).replace(",", " ")
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

// The power in percent above which the engine watches the limit, found by halving; 0 is always
const armedAbove = ({ limit }: Scram) => {
  const watched: { armed?: (arming: Arming) => boolean } = LIMITS[limit]
  const armed = (power: number) =>
    watched.armed?.({ power, blockedScrams: new Set(), atWorkingPressure: false }) ?? true
  if (armed(0)) return 0
  let [off, on] = [0, 100]
  for (let i = 0; i < 40; i++) {
    const middle = (off + on) / 2
    if (armed(middle)) on = middle
    else off = middle
  }
  return Number(on.toFixed(6))
}

const limitText = ({ limit }: Scram) => {
  const { gauge, side, at, inclusive }: Limit & { inclusive?: boolean } = LIMITS[limit]
  const value = `${figure(at)} ${UNITS[gauge]}`
  return inclusive && side === "above" ? `${value} or more` : `${side} ${value}`
}

const activeText = (scram: Scram) => {
  if (scram.blockAbovePower !== undefined) return "until blocked"
  const power = armedAbove(scram)
  return power === 0 ? "always" : `above ${power} % power`
}

// A block point under 1 % is written as a power of ten
const blockText = ({ limit, blockAbovePower: power }: Scram) => {
  if (power === undefined) return "no"
  if (power >= 1) return `above ${power} % power`
  const [digit, exponent] = power.toExponential().split("e-") as [string, string]
  const superscript = exponent
    .split("")
    .map((n) => "⁰¹²³⁴⁵⁶⁷⁸⁹".charAt(Number(n)))
    .join("")
  const counts = LIMITS[limit].gauge === "countRate" ? ` (${figure(countRateAt(power))} counts/s)` : ""
  return `above ${digit} × 10⁻${superscript} % power${counts}`
}

const tableRows = (name: string, table: number) =>
  [...(card(name)?.querySelectorAll("table")[table]?.querySelectorAll("tbody tr") ?? [])].map((row) =>
    [...row.children].map((cell) => cell.textContent),
  )

const button = (name: string) => screen.getByRole("button", { name })
const card = (name: string) => screen.queryByRole("dialog", { name })
const expanded = (name: string) => button(name).getAttribute("aria-expanded")

const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  })

describe("Reference cards", () => {
  beforeEach(() => {
    window.location.hash = "#reactor"
    send.mockClear()
    render(<Board snapshot={snapshot} send={send} />)
  })
  afterEach(cleanup)

  const subpanels = () =>
    screen
      .queryAllByRole("button", { name: /^Reference card:/ })
      .map((found) => found.closest("section")?.querySelector("h2")?.textContent)

  it("has a button on the protections, neutrons, boron control, pressure and room on the bypass and vacuum pumps only", () => {
    expect(subpanels()).toEqual(["Protections", "Neutrons", "Boron control"])
    goTo("#steam-generation")
    expect(subpanels()).toEqual(["Room on the bypass"])
    goTo("#primary")
    expect(subpanels()).toEqual(["Pressure"])
    goTo("#secondary")
    expect(subpanels()).toEqual(["Vacuum pumps"])
    goTo("#primary-overview")
    expect(subpanels()).toEqual([])
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("lists every scram of the engine with its limit and block point", () => {
    fireEvent.click(button(SCRAM_LIMITS))
    const rows = tableRows(SCRAM_LIMITS, 0)
    expect(rows.map(([name]) => name)).toEqual(SCRAMS.map(({ name }) => capital(name)))
    expect(rows).toEqual(
      SCRAMS.map((scram) => [capital(scram.name), limitText(scram), activeText(scram), blockText(scram)]),
    )
  })

  it("shows the withdrawal blocks with the setpoints of the engine, and the reset rule", () => {
    fireEvent.click(button(SCRAM_LIMITS))
    expect(tableRows(SCRAM_LIMITS, 1)).toEqual([
      [`Reactor period below ${LIMITS.periodShort.at} s`, "all rods"],
      [`Average coolant temperature below ${LIMITS.coolantCold.at} °C`, "all rods"],
      ["Scram not reset", "all rods"],
      ["Shutdown banks not fully out", "control banks"],
    ])
    for (const text of [
      "Withdrawal blocks: rods can still be inserted",
      "A scram block comes off by itself when power falls back to its block point.",
      "Scram reset: only with all rods in and no active scram past its limit.",
    ])
      expect(card(SCRAM_LIMITS)?.textContent).toContain(text)
  })

  it("shows the startup rate figures", () => {
    fireEvent.click(button(STARTUP))
    const text = card(STARTUP)?.textContent
    for (const figure of [
      "0.3 decades/minabout 87 sabout +75 pcmcomfortable",
      "0.5 decades/minabout 52 sabout +110 pcmtypical upper target",
      "1 decade/minabout 26 sabout +175 pcmcommon hard limit",
      "aim for about +50 to +100 pcm",
      "below 30 s blocks rod withdrawal and below 15 s scrams",
      "above 1 × 10⁻⁴ % power (10 000 counts/s). It scrams at 100 000 counts/s",
    ])
      expect(text).toContain(figure)
  })

  it("shows the boron dosing figures", () => {
    fireEvent.click(button(BORON))
    const text = card(BORON)?.textContent
    for (const figure of [
      "Near 825 ppm with the plant hot",
      "Up (borate)about 33 L of boric acidabout 17 s",
      "Down (dilute)about 245 L of waterabout 48 s",
      "1100 L, 20 s15 L, 8 sabout 0.4 ppmfine trim",
      "2250 L, 50 s30 L, 16 sabout 1 ppmnormal trim",
      "31,000 L, 3 min150 L, 1.3 minabout 4 to 5 ppmadjustment",
      "45,000 L, 17 min750 L, 7 minabout 20 ppmpower change",
      "525,000 L, 83 min3,500 L, 31 minabout 100 ppmstartup or shutdown",
      "about 12 pcm",
    ])
      expect(text).toContain(figure)
  })

  it("shows the bypass limit text", () => {
    goTo("#steam-generation")
    fireEvent.click(button(BYPASS))
    const text = card(BYPASS)?.textContent
    for (const figure of [
      "most heat the bypass valve can take fully open, in % of full power",
      "Room left = bypass limit − heat to steam generators. It shrinks when the pressure falls",
      "coolant below 289.4 °C: the limit is nothing",
      "opens a quarter. That takes a little more than a quarter of the heat",
      `${takes(0.25, 40).toFixed(1)} % at 40 bar`,
    ])
      expect(text).toContain(figure)
    expect(text).not.toMatch(/rule of thumb|per bar/i)
  })

  it("has the figures of the engine in the bypass limit table", () => {
    goTo("#steam-generation")
    fireEvent.click(button(BYPASS))
    const rows = [...(card(BYPASS)?.querySelectorAll("tbody tr") ?? [])]
    expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toEqual(
      PRESSURES.map((pressure) => [
        `${pressure} bar`,
        `${bypassFlow(1, pressure).toFixed(0)} kg/s`,
        `${takes(1, pressure).toFixed(1)} %`,
      ]),
    )
    // At the rated pressure it is the limit the board reads
    expect(takes(1, 76.3).toFixed(1)).toBe(createEngine("power-10").snapshot().bypassLimit.toFixed(1))
  })

  it("takes more than a quarter of the heat with a quarter of the bypass opening", () => {
    expect(takes(0.25, 40)).toBeGreaterThan(takes(1, 40) / 4)
  })

  it("shows the heat-up steps and the reminder, with RHR off standing out", () => {
    goTo("#primary")
    fireEvent.click(button(HEAT_UP))
    const rows = [...(card(HEAT_UP)?.querySelectorAll("tbody tr") ?? [])]
    expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toEqual([
      ["1", "Pressure control on", "Pressure at 25 bar or more"],
      ["2", "Start the four coolant pumps", "Coolant flow rises to 100 %"],
      ["3", "Cooling water and vacuum on", "Condenser below 150 mbar"],
      ["4", "Condensate pump, heating on", "Deaerator at 105 °C"],
      ["5", "RHR off", "Coolant average starts to rise"],
      ["6", "Level: start-up feed pump", "Steam generator level 33 %"],
      ["7", "Wait", "Pressure stays at 26 bar up to 177 °C, then rises with the coolant to 155 bar"],
      ["8", "Start-up flow = steam flow", "About 5 kg/s, level steady"],
    ])
    expect(rows.map((row) => row.className)).toEqual(["", "", "", "", "marked", "", "", ""])
    expect(card(HEAT_UP)?.textContent).toContain(
      "With RHR on, the plant does not heat up: RHR takes out up to 30 MW, the four pumps add only 14 MW.",
    )
  })

  it("has the figures of the engine on the heat-up card", () => {
    // Step 1: a pump starts at 25 bar and not below
    const start = (pressure: number) =>
      createPrimaryLoop({ ...PRESETS["cold-shutdown"], pressure }).switchPump(0, true)
    expect(start(25)).toBeNull()
    expect(start(24.9)).toContain("below 25 bar")
    // Step 2
    expect(flowTarget(PUMP_COUNT) * 100).toBe(100)
    // Step 3
    expect(COOLING_WATER_FLOW).toBe(51.5)
    // Step 4
    const vacuum = createBypass(0)
    vacuum.senseCondenser(true, 200)
    vacuum.senseCondenser(true, 150)
    expect(vacuum.condenserCause()).toBe("vacuum")
    vacuum.senseCondenser(true, 149.9)
    expect(vacuum.condenserCause()).toBeNull()
    // Step 5: cold shutdown has none running, and without one no feedwater enters
    const cold = createEngine("cold-shutdown")
    expect(cold.snapshot().condensatePumps).not.toContain(true)
    // Step 6: cold shutdown has the heating off, and it holds 105 °C without load
    expect(cold.snapshot().deaeratorHeating).toBe(false)
    expect(deaeratorTarget(0)).toBe(105)
    // Step 8
    expect(pressureSetpoint(177)).toBe(26)
    expect(pressureSetpoint(178)).toBeGreaterThan(26)
    expect(pressureSetpoint(createEngine("hot-standby").snapshot().coolantAverage)).toBe(155)
    // The reminder
    expect(residualHeatRemovalPower(1000, 50, 0)).toBe(30)
    expect(PUMP_COUNT * PUMP_HEAT_MW).toBe(14)
  })

  it("keeps the coolant cold with RHR on and warms it with RHR off, as the heat-up card says", () => {
    const engine = createEngine("cold-shutdown")
    for (let pump = 0; pump < PUMP_COUNT; pump++) engine.send({ type: "switchPump", pump, on: true })
    const after = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) engine.step()
      return engine.snapshot().coolantAverage
    }
    expect(after(600)).toBeCloseTo(50, 1)
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    expect(after(600)).toBeGreaterThan(52)
  })

  it("draws the heat-up card under the pressurizer lamps, with its button on the pressure", () => {
    goTo("#primary")
    fireEvent.click(button(HEAT_UP))
    const pressurizer = screen.getByRole("region", { name: "Pressurizer" })
    expect(pressurizer.lastElementChild).toBe(card(HEAT_UP))
    expect(button(HEAT_UP).closest("section")?.getAttribute("aria-label")).toBe("Pressure")
    fireEvent.click(button("Close reference card"))
    expect(card(HEAT_UP)).toBeNull()
    expect(document.activeElement).toBe(button(HEAT_UP))
  })

  it.each([
    ["#primary", "#secondary", "Vacuum pumps"],
    ["#secondary", "#primary", "Pressure"],
  ])(
    "keeps the heat-up card open from %s to %s, and closes it there with the focus on %s",
    (from, to, plate) => {
      goTo(from)
      fireEvent.click(button(HEAT_UP))
      goTo(to)
      expect(card(HEAT_UP)).not.toBeNull()
      expect(expanded(HEAT_UP)).toBe("true")
      fireEvent.click(button("Close reference card"))
      expect(card(HEAT_UP)).toBeNull()
      expect(document.activeElement).toBe(button(HEAT_UP))
      expect(button(HEAT_UP).closest("section")?.getAttribute("aria-label")).toBe(plate)
    },
  )

  it("opens the heat-up card from the vacuum pumps, and keeps it over a preset load", () => {
    goTo("#secondary")
    fireEvent.click(button(HEAT_UP))
    // Over the third column, away from the pumps of the steps
    expect(screen.getByRole("region", { name: "Deaerator" }).lastElementChild).toBe(card(HEAT_UP))
    expect(button(HEAT_UP).closest("section")?.getAttribute("aria-label")).toBe("Vacuum pumps")
    fireEvent.click(button("Preset: Cold shutdown ▾"))
    fireEvent.click(screen.getByRole("button", { name: "10 % power" }))
    expect(card(HEAT_UP)).not.toBeNull()
  })

  it.each(["#primary-overview", "#secondary-overview", "#steam-generation", "#reactor"])(
    "hides the heat-up card on %s, and not for good",
    (page) => {
      goTo("#primary")
      fireEvent.click(button(HEAT_UP))
      goTo(page)
      expect(screen.queryByRole("dialog")).toBeNull()
      goTo("#primary")
      expect(card(HEAT_UP)).not.toBeNull()
    },
  )

  // The keys as the operator presses them; jsdom tells of the new hash later, so goTo does it here
  const press = (key: string) => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key })
    goTo(window.location.hash)
  }

  it("keeps the heat-up card over the pages between with the arrow keys, both ways", () => {
    goTo("#primary")
    fireEvent.click(button(HEAT_UP))
    for (const [key, between, page] of [
      ["ArrowRight", ["#steam-generation"], "#secondary"],
      ["ArrowLeft", ["#steam-generation"], "#primary"],
    ] as const) {
      for (const other of between) {
        press(key)
        expect(window.location.hash).toBe(other)
        expect(screen.queryByRole("dialog")).toBeNull()
      }
      press(key)
      expect(window.location.hash).toBe(page)
      expect(card(HEAT_UP)).not.toBeNull()
    }
  })

  it.each(["#primary", "#secondary"])(
    "brings the heat-up card back after Esc to the overview, on %s",
    (page) => {
      goTo("#primary")
      fireEvent.click(button(HEAT_UP))
      press("Escape")
      expect(window.location.hash).toBe("#primary-overview")
      expect(screen.queryByRole("dialog")).toBeNull()
      goTo(page)
      expect(card(HEAT_UP)).not.toBeNull()
      // The card that comes back leaves the focus where it is
      expect(document.activeElement).toBe(document.body)
    },
  )

  it("does not bring the heat-up card back after its close button", () => {
    goTo("#primary")
    fireEvent.click(button(HEAT_UP))
    fireEvent.click(button("Close reference card"))
    goTo("#secondary")
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("replaces the hidden heat-up card with a card opened elsewhere", () => {
    goTo("#primary")
    fireEvent.click(button(HEAT_UP))
    goTo("#reactor")
    fireEvent.click(button(BORON))
    goTo("#primary")
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("closes with the second click on its button", () => {
    expect(expanded(BORON)).toBe("false")
    fireEvent.click(button(BORON))
    expect(expanded(BORON)).toBe("true")
    fireEvent.click(button(BORON))
    expect(card(BORON)).toBeNull()
    expect(expanded(BORON)).toBe("false")
  })

  it("closes with its close button, which leaves the focus on the card's button", () => {
    fireEvent.click(button(STARTUP))
    fireEvent.click(button("Close reference card"))
    expect(card(STARTUP)).toBeNull()
    expect(document.activeElement).toBe(button(STARTUP))
  })

  it("stays open on a click elsewhere and while the controls are worked", () => {
    fireEvent.click(button(BORON))
    fireEvent.pointerDown(document.body)
    fireEvent.click(document.body)
    fireEvent.click(button("Start"))
    expect(send).toHaveBeenCalledWith({ type: "startInjection", kind: "borate", litres: 30 })
    expect(card(BORON)).not.toBeNull()
  })

  it("replaces the open card with the other one", () => {
    fireEvent.click(button(STARTUP))
    fireEvent.click(button(BORON))
    expect(screen.getAllByRole("dialog")).toEqual([card(BORON)])
    expect(expanded(STARTUP)).toBe("false")
  })

  it.each(["Escape", "ArrowRight", "ArrowLeft"])(
    "closes on leaving the page with %s from the card",
    (key) => {
      fireEvent.click(button(BORON))
      fireEvent.keyDown(button("Close reference card"), { key })
      goTo(window.location.hash)
      expect(window.location.hash).not.toBe("#reactor")
      goTo("#reactor")
      expect(screen.queryByRole("dialog")).toBeNull()
    },
  )

  it("draws the bypass card over the turbine placeholders, with its button on the room on the bypass", () => {
    goTo("#steam-generation")
    fireEvent.click(button(BYPASS))
    expect(screen.getByRole("region", { name: "Turbine speed" }).lastElementChild).toBe(card(BYPASS))
    expect(button(BYPASS).closest("section")?.getAttribute("aria-label")).toBe("Room on the bypass")
    fireEvent.click(button("Close reference card"))
    expect(card(BYPASS)).toBeNull()
    expect(document.activeElement).toBe(button(BYPASS))
  })

  it.each(["#primary-overview", "#primary", "#reactor"])(
    "closes the bypass card on leaving for %s",
    (page) => {
      goTo("#steam-generation")
      fireEvent.click(button(BYPASS))
      goTo(page)
      expect(screen.queryByRole("dialog")).toBeNull()
      goTo("#steam-generation")
      expect(screen.queryByRole("dialog")).toBeNull()
    },
  )

  it("closes a reactor card on going straight to the steam generation page", () => {
    fireEvent.click(button(BORON))
    goTo("#steam-generation")
    expect(screen.queryByRole("dialog")).toBeNull()
    goTo("#reactor")
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("keeps the bypass card open when a preset is loaded", () => {
    goTo("#steam-generation")
    fireEvent.click(button(BYPASS))
    fireEvent.click(button("Preset: Cold shutdown ▾"))
    fireEvent.click(screen.getByRole("button", { name: "10 % power" }))
    expect(card(BYPASS)).not.toBeNull()
  })

  it("stays open when a preset is loaded", () => {
    fireEvent.click(button(BORON))
    fireEvent.click(button("Preset: Cold shutdown ▾"))
    fireEvent.click(screen.getByRole("button", { name: "10 % power" }))
    expect(card(BORON)).not.toBeNull()
  })
})

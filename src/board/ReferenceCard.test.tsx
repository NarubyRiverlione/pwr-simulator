import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { act } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { bypassFlow } from "../engine/bypass.ts"
import { countRateAt, FULL_POWER_MW } from "../engine/core/core.ts"
import { tabledFeedwaterEnthalpy } from "../engine/feedwater.ts"
import { createEngine } from "../engine/index.ts"
import { FEEDWATER_LOW_SETPOINTS, LIMITS } from "../engine/protection/limits.ts"
import type { Arming, Gauge, Limit } from "../engine/protection/limits.ts"
import { SCRAMS, TURBINE_TRIP_SCRAM } from "../engine/protection/scrams.ts"
import type { Scram } from "../engine/protection/scrams.ts"
import { atPressure } from "../engine/saturation.ts"
import { Board } from "./Board.tsx"
import { loadOnBoard } from "./loadOnBoard.ts"
import { formatIntermediateRange } from "./format.ts"

const snapshot = createEngine().snapshot()
const send = vi.fn()
let show: (next: typeof snapshot) => void

const STARTUP = "Reference card: startup rate"
const BORON = "Reference card: boron dosing"
const BYPASS = "Reference card: bypass limit"
const SCRAM_LIMITS = "Reference card: scram and block limits"

// % of full power the bypass takes at this opening, 0 to 1, and steam pressure in bar
const takes = (opening: number, pressure: number) => {
  const flow = bypassFlow(opening, pressure)
  return (flow * (atPressure(pressure).steamEnthalpy - tabledFeedwaterEnthalpy(105))) / (FULL_POWER_MW * 10)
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
  // Without a setpoint on a gauge it is always watched
  if (limit === undefined) return 0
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
  // The one scram without a setpoint on a gauge needs two readings together
  if (limit === undefined) {
    const { mismatch, level } = FEEDWATER_LOW_SETPOINTS
    return `over ${mismatch} kg/s short, level below ${level} %`
  }
  const { gauge, side, at, inclusive }: Limit & { inclusive?: boolean } = LIMITS[limit]
  // The intermediate range setpoint is in amps, with the power beside it
  const value =
    gauge === "intermediateRange"
      ? `${formatIntermediateRange(at)} (${figure(at)} % power)`
      : `${figure(at)} ${UNITS[gauge]}`
  return inclusive && side === "above" ? `${value} or more` : `${side} ${value}`
}

const activeText = (scram: Scram) => {
  if (scram.blockAbovePower !== undefined) return "until blocked"
  const power = armedAbove(scram)
  return power === 0 ? "always" : `above ${power} % power`
}

// A block point under 1 % is written as a power of ten
const blockText = ({ limit, blockAbovePower: power }: Scram) => {
  if (power === undefined || limit === undefined) return "no"
  if (power >= 1) return `above ${power} % power`
  const [digit, exponent] = power.toExponential().split("e-") as [string, string]
  const superscript = exponent
    .split("")
    .map((n) => "⁰¹²³⁴⁵⁶⁷⁸⁹".charAt(Number(n)))
    .join("")
  const counts = LIMITS[limit].gauge === "countRate" ? ` (${figure(countRateAt(power))} counts/s)` : ""
  // Below the power range it is read on the intermediate range
  return `above ${formatIntermediateRange(power)}, ${digit} × 10⁻${superscript} % power${counts}`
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
    const view = render(<Board snapshot={snapshot} send={send} />)
    show = (next) => view.rerender(<Board snapshot={next} send={send} />)
  })
  afterEach(cleanup)

  const subpanels = () =>
    screen
      .queryAllByRole("button", { name: /^Reference card:/ })
      .map((found) => found.closest("section")?.querySelector("h2")?.textContent)

  it("has a button on the protections, neutrons, history, boron control and room on the bypass only", () => {
    expect(subpanels()).toEqual(["Protections", "Neutrons", "Power history", "Boron control"])
    goTo("#steam-generation")
    expect(subpanels()).toEqual(["Room on the bypass"])
    goTo("#primary")
    expect(subpanels()).toEqual([])
    goTo("#secondary")
    expect(subpanels()).toEqual([])
    goTo("#primary-overview")
    expect(subpanels()).toEqual([])
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("lists every scram of the engine with its limit and block point", () => {
    const { name, abovePower } = TURBINE_TRIP_SCRAM
    const onTrip = [capital(name), `above ${abovePower} % power`, "at a trip", "no"]
    fireEvent.click(button(SCRAM_LIMITS))
    const rows = tableRows(SCRAM_LIMITS, 0)
    expect(rows.map(([first]) => first)).toEqual([
      ...SCRAMS.map((scram) => capital(scram.name)),
      capital(name),
    ])
    expect(rows).toEqual([
      ...SCRAMS.map((scram) => [capital(scram.name), limitText(scram), activeText(scram), blockText(scram)]),
      onTrip,
    ])
  })

  it("says where the warning before each startup scram comes on, as in the engine", () => {
    fireEvent.click(button(SCRAM_LIMITS))
    const { sourceRangeNear: source, intermediateRangeNear: inter, powerRangeLowNear: low } = LIMITS
    expect(card(SCRAM_LIMITS)?.textContent).toContain(
      `Startup scram near: from ${figure(source.at)} counts/s, ${formatIntermediateRange(inter.at)} (${inter.at} % power) and ${low.at} % power, until blocked.`,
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
      "above 1.0e-9 A on the intermediate range, 1 × 10⁻⁴ % power (10 000 counts/s). It scrams at 100 000 counts/s",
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
      "Room left = bypass limit − (heat to steam generators − heat that the turbine takes). It shrinks",
      "coolant below 289.4 °C: the limit is nothing",
      "opens a quarter. That takes a quarter of the heat",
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

  it("takes a quarter of the heat with a quarter of the bypass opening, the feedwater being as warm", () => {
    expect(takes(0.25, 40)).toBeCloseTo(takes(1, 40) / 4, 9)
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

  it("draws the bypass card under the steam relief valve, with its button on the room on the bypass", () => {
    goTo("#steam-generation")
    fireEvent.click(button(BYPASS))
    const room = screen.getByRole("region", { name: "Steam relief valve" }).nextElementSibling
    expect(room?.firstElementChild).toBe(card(BYPASS))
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
    loadOnBoard(show, snapshot, "10 % power")
    expect(card(BYPASS)).not.toBeNull()
  })

  it("stays open when a preset is loaded", () => {
    fireEvent.click(button(BORON))
    loadOnBoard(show, snapshot, "10 % power")
    expect(card(BORON)).not.toBeNull()
  })
})

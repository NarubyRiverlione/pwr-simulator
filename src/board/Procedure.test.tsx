import { cleanup, fireEvent, render, renderHook, screen, within } from "@testing-library/react"
import { act } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import text from "../../docs/plant/procedure.md?raw"
import { BYPASS_SETPOINT, createBypass } from "../engine/bypass.ts"
import { countRateAt } from "../engine/core/core.ts"
import { OUTSIDE_TEMPERATURE } from "../engine/deaerator.ts"
import {
  createEngine,
  LOAD_RATES,
  LOAD_SETPOINT_RANGE,
  PRESET_NAMES,
  ROD_GROUPS,
  TURBINE_SPEEDS,
} from "../engine/index.ts"
import { PUMP_COUNT, PUMP_HEAT_MW } from "../engine/loop.ts"
import { PRESETS } from "../engine/presets.ts"
import { pressureSetpoint } from "../engine/pressureControl.ts"
import { createPrimaryLoop } from "../engine/primary.ts"
import { LIMITS, steamGeneratorLevelHigh } from "../engine/protection/limits.ts"
import { SCRAMS, TURBINE_TRIP_SCRAM } from "../engine/protection/scrams.ts"
import { COOLANT_PROGRAMME } from "../engine/reference.ts"
import { residualHeatRemovalPower } from "../engine/rhr.ts"
import { START_UP_FEED_MOST } from "../engine/startUpFeedPump.ts"
import { Board } from "./Board.tsx"
import { loadOnBoard } from "./loadOnBoard.ts"
import { formatIntermediateRange } from "./format.ts"
import { CHAPTER_PRESETS, CHAPTERS, XENON_TABLE } from "./procedure.ts"
import { useProcedure } from "./useProcedure.ts"

const send = vi.fn()
const snapshot = createEngine().snapshot()

const chapterText = (number: number) => {
  const chapter = CHAPTERS[number - 1]
  return JSON.stringify(chapter)
}

const contains = (number: number, figures: readonly string[]) => {
  for (const figure of figures) expect(chapterText(number)).toContain(figure)
}

const scramOf = (limit: string) => SCRAMS.find((scram) => scram.limit === limit)

describe("the text of the procedure", () => {
  it("has eight chapters, each with start, steps, watch and end", () => {
    expect(CHAPTERS.map(({ title }) => title)).toEqual([
      "Heat-up",
      "Approach to critical",
      "To 1 % power",
      "To 10 % power",
      "Turbine run-up",
      "Synchronising and load",
      "To 100 %",
      "Cool down",
    ])
    for (const [index, chapter] of CHAPTERS.entries()) {
      for (const part of [chapter.start, chapter.steps, chapter.watch, chapter.end])
        expect(part.length).toBeGreaterThan(0)
      expect(chapter.start[0]).toBe(`Preset: ${PRESET_NAMES[CHAPTER_PRESETS[index] as "critical"]}.`)
      expect(chapter.summary).toMatch(/^From .+ to .+\.$/)
    }
  })

  it("loses no step of the file", () => {
    const written = text.split(/\r?\n/).filter((line) => /^\d+\. /.test(line))
    expect(CHAPTERS.flatMap(({ steps }) => steps)).toHaveLength(written.length)
  })

  it("has the figures of the engine in the heat-up", () => {
    const start = (pressure: number) =>
      createPrimaryLoop({ ...PRESETS["cold-shutdown"], pressure }).switchPump(0, true)
    expect(start(25)).toBeNull()
    expect(start(24.9)).toContain("below 25 bar")
    const vacuum = createBypass(0)
    vacuum.senseCondenser(true, 200)
    vacuum.senseCondenser(true, 150)
    expect(vacuum.condenserCause()).toBe("vacuum")
    vacuum.senseCondenser(true, 149.9)
    expect(vacuum.condenserCause()).toBeNull()
    expect(OUTSIDE_TEMPERATURE).toBe(105)
    expect(pressureSetpoint(177)).toBe(26)
    expect(pressureSetpoint(178)).toBeGreaterThan(26)
    const hot = createEngine("hot-standby").snapshot()
    expect(pressureSetpoint(hot.coolantAverage)).toBe(155)
    expect(residualHeatRemovalPower(1000, 50, 0)).toBe(30)
    expect(PUMP_COUNT * PUMP_HEAT_MW).toBe(14)
    const turbine = createEngine("hot-standby").snapshot()
    contains(1, [
      `Lube oil pressure ${turbine.lubeOilPressure} bar`,
      `jacking oil pressure ${turbine.jackingOilPressure} bar`,
      `reaches ${turbine.rotorSpeed} rpm`,
      "reads 8 bar",
      `Gland steam pressure ${turbine.glandSteamPressure} mbar`,
      "about 300 mbar",
      "25 bar or more",
      "below 150 mbar",
      "reaches 105 °C",
      "26 bar up to a coolant average of 177 °C",
      "to 155 bar",
      "up to 30 MW, the four pumps add only 14 MW",
      `below ${LIMITS.coolantCold.at} °C`,
      `about ${hot.coolantAverage.toFixed(0)} °C`,
      `Steam pressure ${BYPASS_SETPOINT.toFixed(0)} bar`,
      `reaches ${hot.steamGeneratorLevel.toFixed(0)} % and holds there`,
      `Steam generator level ${PRESETS["cold-shutdown"].steamGeneratorLevel} %`,
      `at ${START_UP_FEED_MOST} kg/s`,
    ])
  })

  it("has the figures of the engine in the cool down", () => {
    const hot = createEngine("hot-standby").snapshot()
    const cold = createEngine("cold-shutdown").snapshot()
    contains(8, [
      `from ${BYPASS_SETPOINT.toFixed(0)} bar to 69, 62, 56`,
      "below 177 °C and primary pressure below 30 bar",
      "below 8 bar of steam",
      `${hot.boron.toFixed(0)} ppm`,
      `settles at ${cold.coolantAverage.toFixed(0)} °C`,
      `primary pressure about ${cold.pressure.toFixed(0)} bar`,
    ])
  })

  it("has the figures of the engine in the turbine run-up", () => {
    const at10 = createEngine("power-10").snapshot()
    contains(5, [
      `Lube oil pressure ${at10.lubeOilPressure} bar`,
      `jacking oil pressure ${at10.jackingOilPressure} bar`,
      `turbine speed ${at10.rotorSpeed} rpm`,
      `gland steam pressure ${at10.glandSteamPressure} mbar`,
      `condenser pressure about ${at10.condenserPressure.toFixed(0)} mbar`,
      `Bypass opening about ${at10.bypassOpening.toFixed(0)} %`,
      `steam pressure ${at10.steamPressure.toFixed(0)} bar`,
      `coolant average about ${at10.coolantAverage.toFixed(0)} °C`,
      ...TURBINE_SPEEDS.map((speed) => `Press ${speed}`),
      "below 5 rpm",
      "at 3300 rpm",
    ])
    expect(at10).toMatchObject({ turbineTripped: true, turbineTripCause: null, isolationValves: true })
  })

  it("has the groups, limits and rod positions of the engine in the approach", () => {
    const shutdown = ROD_GROUPS.filter(({ bank }) => bank.startsWith("S"))
    contains(2, [
      shutdown.map(({ bank, name }) => (name === bank ? name : `${bank} ${name.slice(-1)}`)).join(", "),
      `${LIMITS.coolantCold.at} °C or more`,
      `below ${LIMITS.periodShort.at} s`,
      `Below ${LIMITS.periodScram.at} s`,
      "at 10 000 counts/s",
      "scrams at 100 000 counts/s",
    ])
    expect(countRateAt(scramOf("sourceRangeScram")?.blockAbovePower ?? 1e-4)).toBeCloseTo(10_000, 0)
    const critical = createEngine("critical").snapshot()
    contains(2, [
      `bank B about ${critical.rods.B[0]?.toFixed(0)} %`,
      `bank C about ${Math.floor(critical.rods.C[0] as number)} %`,
      `Intermediate range about ${formatIntermediateRange(critical.power)}`,
    ])
  })

  // ppm: what the xenon of a history takes off the boron that makes the critical preset critical, to the nearest 5
  const xenonPpm = (power: number, hours: number) => {
    const engine = createEngine()
    engine.send({ type: "loadPreset", preset: "critical", history: { power, hours } })
    return String(5 * Math.round((PRESETS.critical.boron - engine.snapshot().boron) / 5))
  }

  it("has the xenon of the engine in the table, on the chapter and on its card", () => {
    const powers = [30, 50, 80, 100]
    const hours = [0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 36, 48, 60, 72]
    const figures = hours.map((after) => [String(after), ...powers.map((power) => xenonPpm(power, after))])
    expect(XENON_TABLE.head).toEqual(["Hours", ...powers.map((power) => `${power} %`)])
    expect(XENON_TABLE.rows).toEqual(figures)

    window.location.hash = "#reactor"
    render(<Board snapshot={snapshot} send={send} />)
    fireEvent.click(button("Reference card: xenon after a scram"))
    fireEvent.click(button("Procedure"))
    fireEvent.click(button("Chapter 2: Approach to critical"))
    const card = screen.getByRole("dialog", { name: "Reference card: xenon after a scram" })
    for (const shown of [card, panel() as HTMLElement]) {
      const rows = [...shown.querySelectorAll("tbody tr")]
      expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toEqual(figures)
      for (const text of [
        'in ppm of boron, the unit of "Boron concentration"',
        "dilute that much, from 825 to about 585 ppm",
        "1 ppm is worth about 12 pcm",
      ])
        expect(shown.textContent).toContain(text)
    }
    cleanup()
  })

  it("names the buttons of the board in the plot step and the dilution", () => {
    window.location.hash = "#reactor"
    render(<Board snapshot={snapshot} send={send} />)
    contains(
      2,
      ["Show plot", "New plot", "Against rod steps", "Take point", "Dilute", "Start", "Stop"].map(
        (name) => `\\"${name}\\"`,
      ),
    )
    for (const name of ["Show plot", "New plot"]) fireEvent.click(button(name))
    for (const name of ["Against rod steps", "Take point", "Dilute", "Start", "Stop"]) button(name)
    screen.getByRole("radio", { name: /^25000 L of water/ })
    cleanup()
  })

  it.each([
    [3, "critical", "power-1"],
    [4, "power-1", "power-10"],
  ] as const)("ends chapter %i where the next preset starts", (number, from, to) => {
    const next = createEngine(to).snapshot()
    expect(CHAPTER_PRESETS[number - 1]).toBe(from)
    contains(number, [
      `Reactor power ${next.power.toFixed(0)} %`,
      `coolant average about ${next.coolantAverage.toFixed(0)} °C`,
    ])
  })

  it("has the trips and limits of the engine while raising power", () => {
    contains(3, ["Steam flow about 17 kg/s"])
    expect(Math.abs(createEngine("power-1").snapshot().steamFlow - 17)).toBeLessThan(1)
    contains(3, [0.9, 1.1].map(formatIntermediateRange))
    contains(4, [`At 25 % power, ${formatIntermediateRange(25)}`, "Above 10 %"])
    expect(steamGeneratorLevelHigh(61, false)).toBe(true)
    for (const id of ["intermediate-range", "power-range-low"])
      expect(SCRAMS.find((scram) => scram.id === id)?.blockAbovePower).toBe(10)
  })

  it("has the figures of the engine for the way to 100 %", () => {
    const [, high] = LOAD_SETPOINT_RANGE
    const full = createEngine("power-100").snapshot()
    contains(7, [
      `load rate ${LOAD_RATES[1]} %/min`,
      `setpoint to ${high} %`,
      `more than ${COOLANT_PROGRAMME.band} K`,
      `about ${full.coolantAverage.toFixed(0)} °C`,
      `${full.steamPressure.toFixed(1)} bar`,
      `steam pressure about ${full.steamPressure.toFixed(0)} bar`,
      `above ${TURBINE_TRIP_SCRAM.abovePower} % reactor power`,
      "needs 70 bar",
      "below about 682 ppm",
      "5000 L of water",
      '\\"Reheater steam\\"',
      '\\"Feedwater below steam flow\\"',
    ])
    expect(full.turbineLoad).toBeCloseTo(high, 0)
    contains(6, ["leave this chapter after step 12", "follow chapter 7", "follow chapter 8"])
    contains(7, ["The way down from 100 % is not in the procedure yet"])
  })

  it("has the figures of the engine for synchronising and loading", () => {
    const [low] = LOAD_SETPOINT_RANGE
    // The load of this chapter ends at 60 %; the way on to full load is chapter 7
    contains(6, [
      `at 25 % power`,
      `load rate ${LOAD_RATES[0]} %/min`,
      `to 60 %`,
      `to ${low} %`,
      `more than ${COOLANT_PROGRAMME.band} K`,
      `Below ${COOLANT_PROGRAMME.withdrawalBlock} °C`,
      `above ${TURBINE_TRIP_SCRAM.abovePower} % reactor power`,
      "above 10 % turbine load",
      "3001 to 3003 rpm",
      "3500 L of boric acid",
      '\\"Borate\\"',
      '\\"Injected\\"',
    ])
  })
})

const button = (name: string) => screen.getByRole("button", { name })
const panel = () => screen.queryByRole("region", { name: "Procedure" })
const ticks = () => within(panel() as HTMLElement).queryAllByRole<HTMLInputElement>("checkbox")
const ticked = () => ticks().filter((box) => box.checked).length
const title = () => within(panel() as HTMLElement).getByRole("heading", { level: 3 }).textContent

const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  })

let show: (next: typeof snapshot) => void
const load = (preset: string) => loadOnBoard(show, snapshot, preset)

describe("the procedure on the board", () => {
  beforeEach(() => {
    window.location.hash = "#reactor"
    send.mockClear()
    const view = render(<Board snapshot={snapshot} send={send} />)
    show = (next) => view.rerender(<Board snapshot={next} send={send} />)
  })
  afterEach(cleanup)

  it("opens and closes with its button, and by its close button", () => {
    expect(panel()).toBeNull()
    fireEvent.click(button("Procedure"))
    expect(title()).toBe("1. Heat-up")
    fireEvent.click(button("Procedure"))
    expect(panel()).toBeNull()
    fireEvent.click(button("Procedure"))
    fireEvent.click(button("Close procedure"))
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(button("Procedure"))
  })

  it("is dragged by its title, stays there and stays inside the window", () => {
    fireEvent.click(button("Procedure"))
    // A simulated pointer cannot be captured
    const handle = () =>
      Object.assign(panel()?.querySelector("h2") as HTMLElement, { setPointerCapture: () => undefined })
    const pointer = (type: string, x: number, y: number) =>
      fireEvent(handle(), new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }))
    // Without a drag the pointer moves nothing
    pointer("pointermove", 50, 50)
    expect(panel()?.style.left).toBe("")
    pointer("pointerdown", 10, 10)
    pointer("pointermove", 210, 110)
    pointer("pointerup", 210, 110)
    pointer("pointermove", 500, 500)
    expect([panel()?.style.left, panel()?.style.top]).toEqual(["200px", "100px"])
    fireEvent.click(button("Close procedure"))
    fireEvent.click(button("Procedure"))
    expect(panel()?.style.left).toBe("200px")
    pointer("pointerdown", 200, 100)
    pointer("pointermove", -500, 5000)
    expect([panel()?.style.left, panel()?.style.top]).toEqual(["0px", `${window.innerHeight - 200}px`])
  })

  it("shows the parts of a chapter as the file writes them", () => {
    fireEvent.click(button("Procedure"))
    const shown = panel()?.textContent
    const heatUp = CHAPTERS[0]
    for (const heading of ["Start", "Steps", "Watch", "End"]) expect(shown).toContain(heading)
    for (const line of [...(heatUp?.start ?? []), ...(heatUp?.watch ?? []), ...(heatUp?.end ?? [])])
      expect(shown).toContain(line)
    for (const { page, action, check } of heatUp?.steps ?? [])
      expect(shown).toContain(`${page}: ${action} → ${check}`)
  })

  it("keeps its chapter and ticks over the pages", () => {
    fireEvent.click(button("Procedure"))
    fireEvent.click(button("Chapter 4: To 10 % power"))
    fireEvent.click(ticks()[1] as HTMLInputElement)
    for (const hash of ["#primary", "#secondary", "#steam-generation", "#primary-overview"]) {
      goTo(hash)
      expect(title()).toBe("4. To 10 % power")
      expect(ticked()).toBe(1)
    }
    // Also closed and opened again, and after another chapter
    fireEvent.click(button("Close procedure"))
    fireEvent.click(button("Procedure"))
    fireEvent.click(button("Chapter 1: Heat-up"))
    expect(ticked()).toBe(0)
    fireEvent.click(button("Chapter 4: To 10 % power"))
    expect(ticked()).toBe(1)
    fireEvent.click(ticks()[1] as HTMLInputElement)
    expect(ticked()).toBe(0)
  })

  it.each([
    ["Cold shutdown", "1. Heat-up"],
    ["Hot standby", "2. Approach to critical"],
    ["Critical", "3. To 1 % power"],
    ["1 % power", "4. To 10 % power"],
    ["10 % power", "5. Turbine run-up"],
  ])("opens the chapter of %s with nothing ticked when it is loaded", (preset, chapter) => {
    fireEvent.click(button("Procedure"))
    fireEvent.click(ticks()[0] as HTMLInputElement)
    load(preset)
    expect(title()).toBe(chapter)
    expect(ticked()).toBe(0)
    fireEvent.click(button("Chapter 1: Heat-up"))
    expect(ticked()).toBe(0)
  })

  it("does not open by itself at a preset load", () => {
    load("Critical")
    expect(panel()).toBeNull()
    fireEvent.click(button("Procedure"))
    expect(title()).toBe("3. To 1 % power")
  })

  it("shows the chapter up to the highest power for a preset that none starts from, at its end", () => {
    const { result } = renderHook(() => useProcedure("power-100"))
    expect(CHAPTERS[result.current.chapter]?.title).toBe("To 100 %")
    expect(result.current.atEnd).toBe(true)
  })

  it("scrolls to the end of chapter 7 on loading 100 % power, and not after another chapter", () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    load("100 % power")
    fireEvent.click(button("Procedure"))
    expect(title()).toBe("7. To 100 %")
    expect((scroll.mock.contexts[0] as Element).textContent).toMatch(/^End/)
    scroll.mockClear()
    fireEvent.click(button("Chapter 1: Heat-up"))
    fireEvent.click(button("Chapter 7: To 100 %"))
    expect(scroll).not.toHaveBeenCalled()
    Reflect.deleteProperty(Element.prototype, "scrollIntoView")
  })

  it("leaves the page keys working with a tick box in focus", () => {
    fireEvent.click(button("Procedure"))
    const box = ticks()[0] as HTMLInputElement
    box.focus()
    fireEvent.keyDown(box, { key: "4" })
    expect(window.location.hash).toBe("#primary")
  })
})

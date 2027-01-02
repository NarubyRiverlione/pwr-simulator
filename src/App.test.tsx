import { act, cleanup, fireEvent, render, renderHook, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import App from "./App.tsx"
import { createDraw } from "./drawStart.ts"
import type { Draw } from "./drawStart.ts"
import { EXERCISES } from "./exercises.ts"
import { useSimulation } from "./useSimulation.ts"

// Nothing drawn, so that no test depends on chance
const clean: Draw = () => ({})
const app = (draw: Draw | undefined = clean) => {
  const rendered = render(<App draw={draw} />)
  coldShutdown()
  click("Start")
  return rendered
}
// The start that most of these tests look at, which is not the one that is preselected
const coldShutdown = () => {
  click("Surprise me")
  click("Cold shutdown")
}
const read = (name: string) => screen.getByLabelText(name, { selector: "output" }).textContent
const logged = () => {
  click("Event log")
  return within(screen.getByRole("complementary"))
    .getAllByRole("listitem")
    .map((item) => item.textContent)
}
// A history of its own for every draw
function counting(): Draw {
  let draws = 0
  return () => ({ history: { power: 50, hours: 10 + draws++ } })
}
const clock = () => screen.getByLabelText("Plant time").textContent
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
const backToMain = () => click("Back to main")
// A new session with this preset, from the landing page
const load = (preset: string) => {
  backToMain()
  click(preset)
  click("Start")
}
const pass = (milliseconds: number) => act(() => vi.advanceTimersByTime(milliseconds))

function setHidden(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden)
  fireEvent(document, new Event("visibilitychange"))
}

describe("App", () => {
  beforeEach(() => {
    window.location.hash = ""
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] })
  })
  afterEach(() => {
    window.history.replaceState(null, "", "/")
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("runs at 1× from Start", () => {
    app()
    pass(5000)
    expect(clock()).toBe("00:00:05")
    expect(screen.getByRole("button", { name: "1×" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("group", { name: "Hot legs" }).textContent).toBe("Hot legs50 °C")
  })

  it("runs plant time at the playback speed", () => {
    app()
    click("60×")
    pass(2000)
    expect(clock()).toBe("00:02:00")
  })

  it("holds plant time while the tab is hidden", () => {
    app()
    click("10×")
    pass(1000)
    setHidden(true)
    pass(60_000)
    setHidden(false)
    expect(clock()).toBe("00:00:10")
    pass(1000)
    expect(clock()).toBe("00:00:20")
  })

  it("loads a preset at time zero, running at 1×, and stays on the page", () => {
    window.location.hash = "#reactor"
    app()
    click("10×")
    pass(1000)
    load("Hot standby")
    expect(clock()).toBe("00:00:00")
    pass(1000)
    expect(clock()).toBe("00:00:01")
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Reactor")
    click("Event log")
    const log = within(screen.getByRole("complementary"))
    expect(log.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "00:00:00 Loaded preset: Hot standby",
    ])
  })

  it("drops the rods on a scram right after a preset is loaded", () => {
    window.location.hash = "#reactor"
    app()
    const position = () => screen.getByRole("meter", { name: "SC withdrawn" }).getAttribute("aria-valuenow")
    load("Critical")
    // Folded in this narrow window, which is all shutdown rods at 100 %
    expect(screen.getByRole("button", { name: "Shutdown banks: all out" })).toBeDefined()
    click("SCRAM")
    pass(3000)
    expect(position()).toBe("0")
  })

  it("moves rods only while the lever is held, and lets go when a preset is loaded", () => {
    window.location.hash = "#reactor"
    app()
    const position = () => screen.getByRole("meter", { name: "SC withdrawn" }).getAttribute("aria-valuenow")
    const pull = () => fireEvent.keyDown(screen.getByRole("button", { name: "Out" }), { key: " " })
    load("Hot standby")
    click("SC")
    click("10×")
    pull()
    pass(3000)
    expect(position()).toBe("14")
    fireEvent.keyUp(screen.getByRole("button", { name: "Out" }), { key: " " })
    pass(3000)
    expect(position()).toBe("14")
    pull()
    load("Hot standby")
    click("SC")
    click("10×")
    pass(3000)
    expect(position()).toBe("0")
  })

  it("opens with a drawn history, on the panel and in the log", () => {
    window.location.hash = "#reactor"
    app(counting())
    expect(read("Power before scram")).toBe("50 %")
    expect(read("Hours since scram")).toBe("10 h")
    expect(logged()).toEqual([
      "00:00:00 Loaded preset: Cold shutdown",
      "00:00:00 Power history: 50 % power, scram 10 h ago",
      "00:00:00 Reactor tripped at start: steam generator level low",
    ])
    expect(screen.queryByText(/xenon/i)).toBeNull()
  })

  it("draws anew for a preset started from the landing page, also the same one", () => {
    window.location.hash = "#reactor"
    app(counting())
    load("Hot standby")
    expect(read("Hours since scram")).toBe("11 h")
    load("Hot standby")
    expect(read("Hours since scram")).toBe("12 h")
  })

  // As "Choose another" loads it after a session ends
  it("draws anew for a preset loaded without a past in a running session", () => {
    const draw = counting()
    const { result } = renderHook(() => useSimulation(false, draw))
    for (const hours of [10, 11]) {
      act(() => result.current.send({ type: "loadPreset", preset: "hot-standby" }))
      expect(result.current.snapshot.history?.hours).toBe(hours)
    }
  })

  it("shows no history where none is drawn", () => {
    window.location.hash = "#reactor"
    app()
    expect(read("Power before scram")).toBe("—")
    expect(read("Hours since scram")).toBe("—")
  })

  it.each([
    ["80,6", "80 %", "6 h"],
    ["off", "—", "—"],
  ])("follows xenon=%s in the address", (value, power, hours) => {
    window.history.replaceState(null, "", `?xenon=${value}#reactor`)
    // A fixed draw of the speed offset
    vi.spyOn(Math, "random").mockReturnValue(0)
    render(<App />)
    coldShutdown()
    click("Start")
    // Surprise me on the landing page, then another preset started from it
    expect(read("Power before scram")).toBe(power)
    expect(read("Hours since scram")).toBe(hours)
    load("Critical")
    expect(read("Power before scram")).toBe(power)
    expect(read("Hours since scram")).toBe(hours)
  })
})

describe("Landing page", () => {
  beforeEach(() => {
    window.location.hash = ""
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] })
  })
  afterEach(() => {
    window.history.replaceState(null, "", "/")
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const open = (draw: Draw = counting()) => render(<App draw={draw} />)
  const button = (name: string) => screen.queryByRole("button", { name })
  const choose = (name: string, value: string) =>
    fireEvent.change(screen.getByRole("combobox", { name }), { target: { value } })
  const offered = (name: string) =>
    within(screen.getByRole("combobox", { name }))
      .getAllByRole("option")
      .map((option) => Number(option.getAttribute("value")))
  const page = () => screen.getByRole("heading", { level: 1 }).textContent

  it("welcomes under the title, with one sentence", () => {
    open()
    expect(screen.getByText("Welcome to the control room of a pressurised water reactor.")).toBeTruthy()
    expect(screen.queryByText(/Sizewell/)).toBeNull()
  })

  it("opens on the guide, the exercises, the preset, the history and Start, with no board and no Back", () => {
    open()
    // The components of the plant diagram are buttons too, which have tests of their own
    const buttons = screen.getAllByRole("button").filter((item) => !item.closest(".plant"))
    expect(buttons.map((item) => item.textContent)).toEqual([
      "Privacy",
      "Plant guide",
      "First start-up",
      "At the xenon peak",
      "Critical at the peak",
      "Cold, a day and a half later",
      "Cold shutdown",
      "Hot standby",
      "Critical",
      "1 % power",
      "10 % power",
      "100 % power",
      "Surprise me",
      "Choose",
      "No xenon",
      "Start",
    ])
    expect(screen.getByText("Click a component to read about it.")).toBeTruthy()
    expect(screen.queryByLabelText("Plant time")).toBeNull()
  })

  // The text that can be seen: all of them hold their room
  const texts = () =>
    [...EXERCISES.map(({ text }) => text), "A start of your own, without a goal."].filter(
      (text) => screen.getByText(text.replace(/\u00a0/g, " ")).style.visibility !== "hidden",
    )

  it("has First start-up preselected, which Start alone loads, with a speed offset", () => {
    window.location.hash = "#reactor"
    render(<App />)
    expect(button("First start-up")?.getAttribute("aria-pressed")).toBe("true")
    expect(texts()).toEqual([EXERCISES[0]?.text])
    click("Start")
    expect(read("Hours since scram")).toBe("—")
    expect(logged()[0]).toBe("00:00:00 Loaded preset: Hot standby")
  })

  it("shows the text of the chosen exercise, or that the start is the player's own", () => {
    open()
    for (const exercise of EXERCISES) {
      click(exercise.title)
      expect(texts()).toEqual([exercise.text])
    }
    click("Critical")
    expect(texts()).toEqual(["A start of your own, without a goal."])
  })

  it("opens Choose with values of its ranges", () => {
    open()
    click("Choose")
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Power before scram" }).value).toBe("100")
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Hours since scram" }).value).toBe("24")
  })

  it("hides the lists and the history where they do not apply, out of reach", () => {
    open()
    expect(screen.queryByRole("combobox")).toBeNull()
    click("Choose")
    expect(screen.getAllByRole("combobox")).toHaveLength(2)
    click("10 % power")
    expect(screen.queryByRole("combobox")).toBeNull()
    expect(button("Choose")).toBeNull()
    expect(screen.getByText("Choose").closest("fieldset")?.style.visibility).toBe("hidden")
  })

  it.each([
    ["First start-up", "Hot standby", "—", "—"],
    ["At the xenon peak", "Hot standby", "100 %", "8 h"],
    ["Critical at the peak", "Critical", "100 %", "8 h"],
    ["Cold, a day and a half later", "Cold shutdown", "100 %", "36 h"],
  ])("fills in the choice of %s, and Start loads it", (exercise, preset, power, hours) => {
    window.location.hash = "#reactor"
    open()
    click(exercise)
    expect(button(exercise)?.getAttribute("aria-pressed")).toBe("true")
    expect(button(preset)?.getAttribute("aria-pressed")).toBe("true")
    expect(screen.queryByLabelText("Plant time")).toBeNull()
    click("Start")
    expect(read("Power before scram")).toBe(power)
    expect(read("Hours since scram")).toBe(hours)
    expect(logged()[0]).toBe(`00:00:00 Loaded preset: ${preset}`)
  })

  it("lets the fields of an exercise be changed before Start", () => {
    window.location.hash = "#reactor"
    open()
    click("At the xenon peak")
    choose("Hours since scram", "20")
    expect(button("At the xenon peak")?.getAttribute("aria-pressed")).toBe("false")
    click("Start")
    expect(read("Hours since scram")).toBe("20 h")
  })

  it("holds plant time until Start", () => {
    open()
    pass(60_000)
    click("Start")
    expect(clock()).toBe("00:00:00")
    pass(1000)
    expect(clock()).toBe("00:00:01")
  })

  it("leads to the page of the address after Start, and leaves the keys alone before", () => {
    window.location.hash = "#reactor"
    open()
    for (const key of ["ArrowRight", "PageDown", "3", "Escape"]) fireEvent.keyDown(window, { key })
    expect(window.location.hash).toBe("#reactor")
    click("Start")
    expect(page()).toBe("Reactor")
  })

  it("starts the chosen preset with a drawn history", () => {
    window.location.hash = "#reactor"
    open()
    click("Surprise me")
    click("Hot standby")
    click("Start")
    expect(read("Hours since scram")).toBe("10 h")
    expect(logged()[0]).toBe("00:00:00 Loaded preset: Hot standby")
  })

  it("starts with the chosen history, within the ranges of the preset", () => {
    window.location.hash = "#reactor"
    open()
    click("Hot standby")
    click("Choose")
    expect(offered("Power before scram")).toEqual(Array.from({ length: 71 }, (_, i) => 30 + i))
    expect(offered("Hours since scram")).toEqual(Array.from({ length: 71 }, (_, i) => 2 + i))
    choose("Power before scram", "55")
    choose("Hours since scram", "3")
    click("Cold shutdown")
    expect(offered("Hours since scram")).toEqual(Array.from({ length: 61 }, (_, i) => 12 + i))
    click("Start")
    expect(read("Power before scram")).toBe("55 %")
    expect(read("Hours since scram")).toBe("12 h")
  })

  it("starts without a history with No xenon", () => {
    window.location.hash = "#reactor"
    open()
    click("Critical")
    click("No xenon")
    click("Start")
    expect(read("Power before scram")).toBe("—")
  })

  it.each(["1 % power", "10 % power"])("offers no history for %s", (preset) => {
    window.location.hash = "#reactor"
    open()
    click("Choose")
    click(preset)
    expect(button("Surprise me")).toBeNull()
    expect(screen.queryByRole("combobox")).toBeNull()
    click("Start")
    expect(read("Hours since scram")).toBe("—")
    expect(logged()[0]).toBe(`00:00:00 Loaded preset: ${preset}`)
  })

  it("pauses the session under Back to main, and Back returns to it as it was", () => {
    window.location.hash = "#reactor"
    open()
    coldShutdown()
    click("Start")
    click("10×")
    pass(1000)
    click("Event log")
    backToMain()
    expect(page()).toBe("PWR Simulator")
    for (const key of ["ArrowRight", "PageUp", "1", "Escape"]) fireEvent.keyDown(window, { key })
    expect(window.location.hash).toBe("#reactor")
    pass(60_000)
    click("Critical")
    click("Back to session")
    expect(clock()).toBe("00:00:10")
    expect(page()).toBe("Reactor")
    expect(read("Hours since scram")).toBe("10 h")
    expect(screen.getByRole("button", { name: "10×" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("complementary")).toBeTruthy()
    pass(1000)
    expect(clock()).toBe("00:00:20")
    fireEvent.keyDown(window, { key: "ArrowRight" })
    expect(window.location.hash).toBe("#primary")
  })

  it("opens the plant guide, and Back returns with the choices kept and the address leading where it did", () => {
    Element.prototype.scrollIntoView = vi.fn()
    window.location.hash = "#reactor"
    open()
    click("Hot standby")
    click("Choose")
    choose("Hours since scram", "20")
    click("Plant guide")
    expect(page()).toBe("Plant guide")
    expect(button("Start")).toBeNull()
    for (const key of ["ArrowRight", "PageDown", "3", "Escape"]) fireEvent.keyDown(window, { key })
    click("4. What surprises a new operator")
    expect(window.location.hash).toBe("#reactor")
    click("Back")
    expect(button("Hot standby")?.getAttribute("aria-pressed")).toBe("true")
    click("Start")
    expect(page()).toBe("Reactor")
    expect(read("Hours since scram")).toBe("20 h")
  })

  it.each([
    ["a click", (part: HTMLElement) => fireEvent.click(part)],
    ["Enter", (part: HTMLElement) => fireEvent.keyDown(part, { key: "Enter" })],
  ])("opens the guide at a component of the diagram on %s, and Back keeps the choices", (_, choose) => {
    const scrolled: string[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.id)
    }
    render(<App draw={clean} />)
    click("Hot standby")
    click("No xenon")
    choose(screen.getByRole("button", { name: "Condenser" }))
    expect(scrolled).toEqual(["condenser"])
    const diagram = within(screen.getByRole("group", { name: "Plant diagram" }))
    expect(diagram.getByRole("button", { name: "Condenser" }).getAttribute("aria-current")).toBe("true")
    click("Back")
    for (const name of ["Hot standby", "No xenon"])
      expect(screen.getByRole("button", { name }).getAttribute("aria-pressed")).toBe("true")
  })

  it("opens the privacy notice, and Back returns with the choices kept", () => {
    Element.prototype.scrollIntoView = vi.fn()
    open()
    click("Hot standby")
    click("No xenon")
    click("Privacy")
    expect(page()).toBe("Privacy")
    expect(button("Start")).toBeNull()
    expect(screen.getByText(/a short signal every 5 minutes/)).toBeTruthy()
    const contact = screen.getByRole("link", { name: "pwr-sim@naruby.link" })
    expect(contact.getAttribute("href")).toBe("mailto:pwr-sim@naruby.link")
    click("Back")
    expect(page()).toBe("PWR Simulator")
    for (const name of ["Hot standby", "No xenon"])
      expect(button(name)?.getAttribute("aria-pressed")).toBe("true")
  })

  it("leaves a paused session unchanged under the plant guide", () => {
    Element.prototype.scrollIntoView = vi.fn()
    window.location.hash = "#reactor"
    open()
    click("Start")
    click("10×")
    pass(1000)
    backToMain()
    click("Plant guide")
    for (const key of ["ArrowRight", "PageUp", "1", "Escape"]) fireEvent.keyDown(window, { key })
    pass(60_000)
    click("Back")
    click("Back to session")
    expect(window.location.hash).toBe("#reactor")
    expect(clock()).toBe("00:00:10")
    expect(screen.getByRole("button", { name: "10×" }).getAttribute("aria-pressed")).toBe("true")
  })

  it("replaces the session on Start, keeping the choice made before", () => {
    window.location.hash = "#reactor"
    open()
    click("Surprise me")
    click("Hot standby")
    click("Start")
    click("10×")
    pass(1000)
    click("Event log")
    backToMain()
    expect(screen.getByRole("button", { name: "Hot standby" }).getAttribute("aria-pressed")).toBe("true")
    click("Start")
    expect(clock()).toBe("00:00:00")
    expect(read("Hours since scram")).toBe("11 h")
    expect(screen.queryByRole("complementary")).toBeNull()
    pass(1000)
    expect(clock()).toBe("00:00:01")
  })
})

describe("the speed offset of a session", () => {
  afterEach(cleanup)

  // A history and an offset of its own for every draw
  function offsets(): Draw {
    let draws = 0
    return () => {
      const n = draws++
      return { history: { power: 50, hours: 10 + n }, speedOffset: 0.2 + n / 100 }
    }
  }
  const session = (draw: Draw) => renderHook(() => useSimulation(false, draw)).result
  const chosen = { power: 80, hours: 6 }
  const none = { iodine: 0, xenon: 0 }

  it.each([
    ["surprise", {}, { power: 50, hours: 10 }],
    ["choose", { history: chosen }, chosen],
    ["none", { iodineXenon: none }, null],
  ] as const)("is drawn for a start with %s", (_kind, past, history) => {
    const result = session(offsets())
    act(() => result.current.send({ type: "loadPreset", preset: "hot-standby", ...past }))
    expect(result.current.snapshot).toMatchObject({ speedOffset: 0.2, history })
  })

  it("is kept when the command carries it, and drawn anew for the next preset", () => {
    const result = session(offsets())
    act(() => result.current.send({ type: "loadPreset", preset: "power-10", speedOffset: -0.3 }))
    expect(result.current.snapshot.speedOffset).toBe(-0.3)
    act(() => result.current.send({ type: "loadPreset", preset: "power-10" }))
    expect(result.current.snapshot.speedOffset).toBeCloseTo(0.21)
  })

  it("is kept by a restart of a power preset, which still starts without xenon with off", () => {
    const result = session(createDraw("?xenon=off", () => 0))
    act(() => result.current.send({ type: "loadPreset", preset: "power-10", speedOffset: 0.3 }))
    expect(result.current.snapshot).toMatchObject({ speedOffset: 0.3, xenon: 0 })
  })
})

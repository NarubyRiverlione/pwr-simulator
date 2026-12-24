// @vitest-environment jsdom
/// <reference lib="dom" />
/**
 * The report page as a browser runs it: graphs, setpoint lines, markers, zoom and the read-out.
 */
import { runInThisContext } from "node:vm"
import { beforeEach, describe, expect, it } from "vitest"
import { LIMITS } from "../src/engine/protection/limits.ts"
import type { Limit } from "../src/engine/protection/limits.ts"
import { createEngine } from "../src/engine/index.ts"
import { createRecorder, PANELS } from "./report-data.ts"
import { toReportHtml } from "./report.ts"

// The two setpoints watched only at power, which this run adds to its first ten seconds
const AT_POWER = [LIMITS.pressureLowScram, LIMITS.flowLowScram]

// A recorded minute with a scram after ten seconds
function page(failure?: string, periods: Readonly<Record<number, number>> = { 30: 250 }) {
  const engine = createEngine("critical")
  const recorder = createRecorder()
  for (let second = 0; second <= 60; second++) {
    if (second === 11) engine.send({ type: "scram" })
    if (second > 0) for (let step = 0; step < 10; step++) engine.step()
    const snapshot = engine.snapshot()
    const limits = second < 10 ? [...snapshot.limits, ...AT_POWER] : snapshot.limits
    // By default one long period, so that the period axis is as wide as in a real run
    const period = periods[second] ?? snapshot.period
    recorder.observe({ ...snapshot, limits, period }, second)
  }
  const info = { name: "demo", description: "A <demo> run", csv: "demo.csv", failure }
  return toReportHtml(info, recorder.recording())
}

function open(html: string) {
  const parsed = new DOMParser().parseFromString(html, "text/html")
  const script = parsed.querySelector("script:not([type])")?.textContent as string
  document.body.innerHTML = parsed.body.innerHTML
  // A block of its own, so that the script can run once per test
  runInThisContext(`{${script}}`)
}

// A run of a few seconds with these power values and no other setpoints
function openPowers(powers: readonly number[], limits: readonly Limit[]) {
  const snapshot = createEngine("critical").snapshot()
  const recorder = createRecorder()
  for (const [second, power] of powers.entries()) recorder.observe({ ...snapshot, limits, power }, second)
  open(toReportHtml({ name: "demo", description: "", csv: "demo.csv" }, recorder.recording()))
}

const figure = (title: string) => document.querySelector(`svg[aria-label="${title}"]`) as SVGSVGElement
const texts = (parent: Element, selector: string) =>
  [...parent.querySelectorAll(selector)].map((node) => node.textContent)

const yTicks = (title: string) => texts(figure(title), "text.tick").filter((text) => !text?.includes(":"))

// Height of a period setpoint line in the drawing
const lineY = (level: string) => {
  const line = figure("Reactor period").querySelector(`path.setpoint.${level}`)?.getAttribute("d") as string
  return Number(line.slice(1).split(/[ LMh]/)[1])
}

// The graph is 480 wide on screen, so a pixel is a unit of the drawing: the plot runs from 56 to 472
function pointer(target: Element, type: string, clientX: number) {
  target.getBoundingClientRect = () => ({ left: 0, width: 480 }) as DOMRect
  target.dispatchEvent(new MouseEvent(type, { clientX, bubbles: true }))
}

describe("report page", () => {
  beforeEach(() => open(page()))

  it("needs no network: nothing is loaded from elsewhere", () => {
    const html = page()
    expect(html).not.toMatch(/<link|<img|<script src|@import|url\(http|fetch\(/)
    expect(html.match(/https?:\/\/[^"' )]+/g)).toEqual(["http://www.w3.org/2000/svg"])
    expect(html).toContain("A &lt;demo&gt; run")
    expect(document.querySelector("a")?.getAttribute("href")).toBe("demo.csv")
  })

  it("draws every graph with a line per value", () => {
    expect(document.querySelectorAll("figure")).toHaveLength(PANELS.length)
    for (const panel of PANELS) {
      const lines = figure(panel.title).querySelectorAll("path.series")
      expect(lines).toHaveLength(panel.series.length)
      expect([...lines].some((line) => line.getAttribute("d") !== "")).toBe(true)
    }
  })

  it("marks the scram with its time, and lists it", () => {
    const marker = figure("Power").querySelector("line.scram") as Element
    expect(marker.textContent).toBe("0:00:10 SCRAM: manual")
    expect(texts(document.body, "#events li")).toContain("0:00:10 SCRAM: manual")
  })

  it("draws setpoints as lines only while the engine watches them", () => {
    const labels = texts(figure("Primary pressure"), ".setpoint-label")
    expect(labels).toEqual(
      expect.arrayContaining(["scram above 165.5", "scram below 129.6", "alarm below 150"]),
    )
    // Watched for ten seconds only, so the line ends well before the right edge at 472
    const flow = figure("Coolant flow").querySelector("path.setpoint.scram")?.getAttribute("d") as string
    const ends = [...flow.matchAll(/[ML]([\d.]+)/g)].map((match) => Number(match[1]))
    expect(Math.max(...ends)).toBeLessThan(200)
    // Blocked in the critical preset until the scram takes the power down: the line starts after it
    const source = figure("Count rate").querySelector("path.setpoint.scram")?.getAttribute("d") as string
    expect(Number(source.slice(1).split(" ")[0])).toBeGreaterThan(125)
  })

  it("marks the period setpoints as alarm and scram", () => {
    const labels = texts(figure("Reactor period"), ".setpoint-label")
    expect(labels.sort()).toEqual(["alarm below 30", "scram below 15"])
    // Apart enough on the log axis for each label to stand above its own line
    for (const level of ["alarm", "scram"]) {
      const label = [...figure("Reactor period").querySelectorAll(".setpoint-label")].find((node) =>
        node.textContent?.startsWith(level),
      )
      expect(Number(label?.getAttribute("y"))).toBeCloseTo(lineY(level) - 3, 0)
    }
    expect(lineY("scram") - lineY("alarm")).toBeGreaterThan(20)
  })

  it("puts a label under its line where the lines are too close for both above", () => {
    // Twelve decades of power, so that two setpoints 6 % apart almost touch
    openPowers([1e-10, 100], [LIMITS.powerHigh, LIMITS.powerRangeHigh])
    const places = [...figure("Power").querySelectorAll(".setpoint-label")].map((node) =>
      Number(node.getAttribute("y")),
    )
    expect(places).toHaveLength(2)
    expect(Math.abs((places[0] as number) - (places[1] as number))).toBeGreaterThanOrEqual(11)
  })

  it("marks values between the decades on a log axis that spans few of them", () => {
    expect(yTicks("Reactor period")).toEqual(["20", "50", "100", "200"])
  })

  it("keeps a log axis to whole decades where two or more are in view", () => {
    open(page(undefined, { 30: 900, 31: 2 }))
    expect(yTicks("Reactor period")).toEqual(["10", "100", "1000"])
  })

  it("marks round values on a log axis zoomed in further than that", () => {
    openPowers([99, 101], [])
    expect(yTicks("Power")).toEqual(["99", "100", "101"])
  })

  it("leaves a negative or very long period out, and says so", () => {
    open(page(undefined, { 20: 100, 21: -50, 22: 100, 23: 5000, 24: 100 }))
    const line = figure("Reactor period").querySelector("path.series")?.getAttribute("d") as string
    // Three points on their own, between the gaps
    expect(line.match(/h0\.1/g)?.length).toBeGreaterThanOrEqual(3)
    expect(yTicks("Reactor period")).not.toContain("5000")
    expect(figure("Reactor period").parentElement?.textContent).toContain(
      "gaps if negative, infinite or over 1000 s",
    )
  })

  it("says when a graph has no value to show", () => {
    expect(figure("Reactor period").textContent).not.toContain("no values")
    pointer(figure("Power"), "pointerdown", 56)
    pointer(figure("Power"), "pointerup", 100)
    expect(figure("Reactor period").textContent).toContain("no values to show")
  })

  it("zooms into a dragged stretch and back out on a double click", () => {
    const ticks = () => texts(figure("Power"), "text.tick").filter((text) => text?.includes(":"))
    expect(ticks()).toContain("0:01:00")
    pointer(figure("Power"), "pointerdown", 56)
    pointer(figure("Power"), "pointermove", 160)
    expect(Number(figure("Power").querySelector(".selection")?.getAttribute("width"))).toBeCloseTo(104, 0)
    pointer(figure("Power"), "pointerup", 160)
    expect(ticks()).toEqual(["0:00:00", "0:00:05", "0:00:10", "0:00:15"])
    figure("Power").dispatchEvent(new MouseEvent("dblclick"))
    expect(ticks()).toContain("0:01:00")
  })

  it("does not zoom on a click", () => {
    const before = figure("Power").innerHTML
    pointer(figure("Power"), "pointerdown", 200)
    pointer(figure("Power"), "pointerup", 201)
    expect(figure("Power").innerHTML).toBe(before)
  })

  it("reads all graphs at the time under the pointer", () => {
    // 10 of 60 seconds into the plot
    pointer(figure("Fuel temperature"), "pointermove", 56 + 416 / 6 + 0.5)
    expect(document.getElementById("cursor")?.textContent).toBe("t = 0:00:10 — SCRAM: manual")
    expect(figure("Coolant flow").parentElement?.textContent).toContain("Flow 100")
  })
})

describe("report page of a failed run", () => {
  it("says what failed", () => {
    open(page("pressure 0 out of range at plant time 5 s"))
    expect(document.querySelector(".failure")?.textContent).toBe(
      "FAILED: pressure 0 out of range at plant time 5 s. The graphs stop there.",
    )
  })
})

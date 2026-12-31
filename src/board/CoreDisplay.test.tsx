import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import type { Command, Engine } from "../engine/index.ts"
import { CoreDisplay } from "./CoreDisplay.tsx"

const marker = () => screen.queryByRole("button", { name: "Shutdown banks: all out" })
const expanded = () => marker()?.getAttribute("aria-expanded")
const shutdownMeter = () => screen.queryByRole("meter", { name: "SA1 withdrawn" })
const press = () => fireEvent.click(marker() as HTMLElement)

// The critical preset has all shutdown rods out; the display is drawn again from the engine after every change
function show(engine: Engine = createEngine("critical")) {
  const view = render(<CoreDisplay {...engine.snapshot()} />)
  return (command: Command, steps = 10) => {
    engine.send(command)
    for (let step = 0; step < steps; step++) engine.step()
    view.rerender(<CoreDisplay {...engine.snapshot()} />)
  }
}

// What takes a shutdown rod out of the fully out position
const INSERTIONS: readonly (readonly [string, readonly Command[]])[] = [
  ["a scram", [{ type: "scram" }]],
  [
    "an insertion by hand",
    [
      { type: "selectRods", selection: "SC" },
      { type: "moveRods", direction: "in" },
    ],
  ],
  ["a preset", [{ type: "loadPreset", preset: "cold-shutdown" }]],
]

describe("Shutdown banks on the core display of a narrow window", () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("are folded to a marker while all are fully out, and the control banks stay", () => {
    show()
    expect(expanded()).toBe("false")
    expect(shutdownMeter()).toBeNull()
    expect(screen.getByRole("meter", { name: "A1 withdrawn" })).toBeDefined()
  })

  it("open and fold by hand", () => {
    show()
    press()
    expect(expanded()).toBe("true")
    expect(shutdownMeter()).not.toBeNull()
    press()
    expect(expanded()).toBe("false")
    expect(shutdownMeter()).toBeNull()
  })

  it.each(INSERTIONS)("open by themselves on %s, with nothing to fold them away", (_, commands) => {
    const send = show()
    for (const command of commands) send(command)
    expect(marker()).toBeNull()
    expect(shutdownMeter()).not.toBeNull()
    expect(screen.getByRole("heading", { name: "Shutdown banks" })).toBeDefined()
  })

  it("stay open while withdrawn, and fold once all are out, also after an opening by hand", () => {
    const send = show()
    press()
    send({ type: "selectRods", selection: "SC" })
    send({ type: "moveRods", direction: "in" }, 100)
    send({ type: "releaseRods" })
    send({ type: "moveRods", direction: "out" })
    expect(marker()).toBeNull()
    expect(shutdownMeter()).not.toBeNull()
    send({ type: "moveRods", direction: "out" }, 600)
    expect(expanded()).toBe("false")
    expect(shutdownMeter()).toBeNull()
  })

  it("are never folded in a wide window", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }))
    show()
    expect(marker()).toBeNull()
    expect(shutdownMeter()).not.toBeNull()
  })
})

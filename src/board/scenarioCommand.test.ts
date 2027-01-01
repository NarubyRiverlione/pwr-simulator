/// <reference types="vite/client" />
/**
 * The load drop command is for scenarios only (ADR 0023): no code outside the engine sends it.
 */
import { describe, expect, it } from "vitest"

const sources = import.meta.glob(["../**/*.{ts,tsx}", "!../engine/**", "!../**/*.test.{ts,tsx}"], {
  query: "?raw",
  import: "default",
  eager: true,
})

describe("the load drop command", () => {
  it("is sent by no code of the board or the app", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50)
    const senders = Object.entries(sources).filter(([, text]) => String(text).includes("scenarioLoadDrop"))
    expect(senders.map(([file]) => file)).toEqual([])
  })
})

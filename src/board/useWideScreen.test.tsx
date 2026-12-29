import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createEngine } from "../engine/index.ts"
import { ReactorPanel } from "./ReactorPanel.tsx"

const snapshot = createEngine().snapshot()
const plot = {
  shown: false,
  axis: "rods" as const,
  points: [],
  show: vi.fn(),
  restart: vi.fn(),
  take: vi.fn(),
  removeLast: vi.fn(),
  clear: vi.fn(),
}
const panel = () =>
  render(<ReactorPanel snapshot={snapshot} send={vi.fn()} openCard={null} showCard={vi.fn()} plot={plot} />)
const column = () => screen.getByRole("region", { name: "Coolant readings" }).parentElement?.className

// A window that can be resized, as far as the hook asks about it
function resizable(wide: boolean) {
  const query = { matches: !wide, listener: vi.fn() as () => void }
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return query.matches
    },
    addEventListener: (_: string, listener: () => void) => {
      query.listener = listener
    },
    removeEventListener: vi.fn(),
  }))
  return (nowWide: boolean) =>
    act(() => {
      query.matches = !nowWide
      query.listener()
    })
}

describe("Coolant readings on the reactor panel", () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("are under the core display in a wide window and on the left in a narrow one, also after a resize", () => {
    const resize = resizable(true)
    panel()
    expect(column()).toBe("coolant-row")
    resize(false)
    expect(column()).toBe("side-column left")
    resize(true)
    expect(column()).toBe("coolant-row")
  })

  it("are on the left where the width cannot be asked", () => {
    panel()
    expect(column()).toBe("side-column left")
  })
})

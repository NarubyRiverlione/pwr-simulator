// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { HEARTBEAT_MINUTES, startStatistics } from "./statistics.ts"

const LIVE = "pwr-sim.naruby.link"
const scripts = () => [...document.head.querySelectorAll("script")]
const minutes = (count: number) => vi.advanceTimersByTime(count * 60_000)

function umami() {
  const track = vi.fn(() => Promise.resolve())
  vi.stubGlobal("umami", { track })
  return track
}

const see = (state: DocumentVisibilityState) =>
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state)

describe("visitor statistics", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    see("visible")
  })
  afterEach(() => {
    document.head.replaceChildren()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each(["localhost", "html-classic.itch.zone", "naruby.link", "pwr-sim.naruby.link.example.com", ""])(
    "requests nothing and counts nothing on the host '%s'",
    (host) => {
      const track = umami()
      startStatistics(host)
      minutes(60)
      expect(scripts()).toEqual([])
      expect(track).not.toHaveBeenCalled()
    },
  )

  it("loads the script of Umami on the live site, with Do Not Track respected and errors tied to this build", () => {
    startStatistics(LIVE)
    expect(scripts().map((script) => script.src)).toEqual(["https://cloud.umami.is/script.js"])
    expect({ ...scripts()[0]?.dataset }).toEqual({
      websiteId: "dbe77f5a-01e8-4699-b62c-70d0bac57056",
      doNotTrack: "true",
      errors: "true",
      release: __BUILD__,
    })
  })

  it("sends a heartbeat every 5 minutes, without any data of its own", () => {
    expect(HEARTBEAT_MINUTES).toBe(5)
    const track = umami()
    startStatistics(LIVE)
    minutes(4.9)
    expect(track).not.toHaveBeenCalled()
    minutes(10.1)
    expect(track.mock.calls).toEqual([["heartbeat"], ["heartbeat"], ["heartbeat"]])
  })

  it("sends no heartbeat while the tab is hidden", () => {
    const track = umami()
    startStatistics(LIVE)
    see("hidden")
    minutes(30)
    expect(track).not.toHaveBeenCalled()
    see("visible")
    minutes(5)
    expect(track).toHaveBeenCalledOnce()
  })

  it("does nothing when the script is blocked", () => {
    startStatistics(LIVE)
    expect(() => minutes(30)).not.toThrow()
  })
})

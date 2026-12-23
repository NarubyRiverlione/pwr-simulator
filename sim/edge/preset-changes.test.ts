import { describe, expect, it } from "vitest"
import { runScenario } from "../scenario.ts"

describe("edge: presets swapped during a run", () => {
  it("starts over, paused, from each loaded preset", () => {
    const { final } = runScenario({
      preset: "cold-shutdown",
      seconds: 600,
      operate: (snapshot, send) => {
        if (snapshot.preset === "cold-shutdown" && snapshot.plantTime === 300)
          send({ type: "loadPreset", preset: "hot-standby" })
      },
    })
    expect(final).toMatchObject({ preset: "hot-standby" })
    expect(final.coolantAverage).toBeCloseTo(291.5, 1)
    expect(final.plantTime).toBeCloseTo(300, 6)
  })
})

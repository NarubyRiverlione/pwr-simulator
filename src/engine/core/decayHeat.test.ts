import { describe, expect, it } from "vitest"
import { createDecayHeat } from "./decayHeat.ts"

const DAY = 86_400

// A core that was at full power for this long and then shut down, read so long after
function after(run: number, shutdown: number) {
  const decay = createDecayHeat()
  decay.step(1, run)
  decay.step(0, shutdown)
  return decay.heat() * 100
}

describe("decay heat", () => {
  it.each([
    [1, 6.2],
    [60, 3.6],
    [3600, 1.3],
    [8 * 3600, 0.6],
    [DAY, 0.4],
  ])("%i s after a long run at full power is about %f %%", (seconds, percent) => {
    expect(Math.abs(after(60 * DAY, seconds) / percent - 1)).toBeLessThan(0.01)
  })

  it("is within the plant band an hour after two days at 30 %", () => {
    const decay = createDecayHeat()
    decay.step(0.3, 2 * DAY)
    decay.step(0, 3600)
    // 30 % of the 1.3 ± 0.3 % after a long run at full power (ADR 0009)
    expect(Math.abs(decay.heat() * 100 - 0.39)).toBeLessThanOrEqual(0.09)
  })

  it("is zero in a core that has not been at power", () => {
    expect(createDecayHeat().heat()).toBe(0)
  })

  it("follows the power history: less after a shorter or a lower run", () => {
    expect(after(3600, 3600)).toBeLessThan(after(DAY, 3600))
    const half = createDecayHeat()
    half.step(0.5, 60 * DAY)
    expect(half.heat()).toBeCloseTo(after(60 * DAY, 0) / 200, 9)
  })

  it("comes out the same in small steps as in one large one", () => {
    const fine = createDecayHeat()
    for (let i = 0; i < 36_000; i++) fine.step(1, 0.1)
    expect(fine.heat() * 100).toBeCloseTo(after(3600, 0), 9)
  })
})

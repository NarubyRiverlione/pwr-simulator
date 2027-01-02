/**
 * From cold shutdown to 100 % turbine load in one run (ADR 0014): the start-up feed pump fills the steam generators from
 * the full storage tank, which makes the room for reject by hand to bring the hotwell back to its normal level.
 */
import { describe, expect, it } from "vitest"
import { createEngine, STEP_SECONDS } from "../../../src/engine/index.ts"
import type { Snapshot } from "../../../src/engine/index.ts"
import { raiseToFull, raiseToHandOver, runHolding, startUp, withFeedPump } from "../../operators.ts"
import type { Operate } from "../../operators.ts"

const HOUR = 3600

// Percent of bank D and litres of water of step 8 of chapter 7
const RODS_FAR_OUT = 90
const DILUTION = 2500

const toTenPercent = withFeedPump((s, send) => (s.power >= 0.001 ? raiseToHandOver : startUp)(s, send))

// As chapter 7 goes on at full load: dilutes when the rods are far out. From cold the xenon builds from nothing
const onward: Operate = (s, send) => {
  raiseToFull(s, send)
  const far = (s.rods.D[0] as number) >= RODS_FAR_OUT && s.loadSetpoint === 100
  if (far && s.injection === null) send({ type: "startInjection", kind: "dilute", litres: DILUTION })
}

describe("golden: from cold shutdown to 100 %", () => {
  it("has room in the tank for reject by hand to bring the hotwell back to 50 %", () => {
    const engine = createEngine("cold-shutdown")
    const run = (operate: Operate, until: (s: Snapshot) => boolean, since = 0) => {
      let s = engine.snapshot()
      while (!until(s)) {
        expect(s.plantTime).toBeLessThan(30 * HOUR)
        operate({ ...s, plantTime: s.plantTime - since }, engine.send)
        for (let step = 0; step < 1 / STEP_SECONDS; step++) engine.step()
        s = engine.snapshot()
      }
      return s
    }
    const ten = run(toTenPercent, (s) => s.power >= 9.7)
    const full = run(onward, (s) => s.plantTime - ten.plantTime >= 135 * 60, ten.plantTime)
    expect(full.end).toBeNull()
    expect(full.turbineLoad).toBeGreaterThan(99)
    expect(full.hotwellLevel).toBeGreaterThan(53)
    expect(1700 - full.tankContent).toBeGreaterThan(40)

    engine.send({ type: "switchHotwellValve", valve: "reject", position: "open" })
    let after = full
    while (after.hotwellLevel > 50 && after.plantTime < full.plantTime + 600) after = runHolding(engine, 1)
    expect(after.hotwellLevel).toBeLessThanOrEqual(50)
    expect(after.tankContent).toBeGreaterThan(full.tankContent + 30)
    expect(after.tankContent).toBeLessThan(1700)
  }, 600_000)
})

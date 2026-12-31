import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import { FEEDWATER_VALVE_FLOW } from "./feedwaterValve.ts"
import { PRESETS } from "./presets.ts"
import { createPrimaryLoop, type SecondaryEnergy } from "./primary.ts"

// MJ that came in less what left and what is stored
const gap = (e: SecondaryEnergy) =>
  e.primary +
  e.feedwaterHeating +
  e.feedPumps +
  e.makeup -
  e.coolingWater -
  e.reject -
  e.atmosphere -
  e.uncooled -
  e.stored

// A power preset with its core held at this part of full power, without the reactor
function atPower(part: number, seconds: number) {
  const loop = createPrimaryLoop(PRESETS["power-10"])
  loop.switchFeedwaterValveMode("manual")
  for (let i = 0; i < seconds * 10; i++) {
    // Every ten seconds the valve takes what the steam asks, and more or less for the level, as an operator would
    if (i % 100 === 0) {
      const { steamFlow, programmedLevel, steamGeneratorLevel } = loop.readout()
      const wanted = Math.max(steamFlow + 10 * (programmedLevel - steamGeneratorLevel), 0)
      loop.setFeedwaterValveOpening((wanted / FEEDWATER_VALVE_FLOW) * 100)
    }
    loop.step(0.1, part * 3411)
  }
  return loop
}

describe("energy balance of the secondary side", () => {
  it.each([
    [0.1, 58],
    [0.3, 159],
  ])(
    "closes in steady state at %f of full power, with about %i MW of heating from outside",
    (part, heating) => {
      const loop = atPower(part, 3600)
      const before = loop.readout()
      for (let i = 0; i < 600; i++) loop.step(0.1, part * 3411)
      const now = loop.readout()

      expect(Math.abs(now.feedwaterHeating - heating)).toBeLessThan(heating * 0.07)
      expect(Math.abs(gap(now.secondaryEnergy))).toBeLessThan(0.01)
      // What the sea takes up at this condenser temperature, worked out apart from the steam
      const sea = (1 - Math.exp(-239 / 211)) * 211 * (now.condenserTemperature - 12)
      const cooled = (now.secondaryEnergy.coolingWater - before.secondaryEnergy.coolingWater) / 60
      expect(cooled / sea).toBeCloseTo(1, 2)
    },
  )

  it("closes with makeup and reject open together and steam to the atmosphere", () => {
    const engine = createEngine("power-10")
    engine.send({ type: "switchHotwellValve", valve: "makeup", position: "open" })
    engine.send({ type: "switchHotwellValve", valve: "reject", position: "open" })
    engine.send({ type: "setSteamReliefMode", mode: "manual" })
    engine.send({ type: "setSteamReliefOpening", percent: 30 })
    for (let i = 0; i < 6000; i++) engine.step()
    const { secondaryEnergy } = engine.snapshot()

    expect(secondaryEnergy.makeup).toBeGreaterThan(1000)
    expect(secondaryEnergy.reject).toBeGreaterThan(1000)
    expect(secondaryEnergy.atmosphere).toBeGreaterThan(10_000)
    expect(Math.abs(gap(secondaryEnergy))).toBeLessThan(0.01)
  })

  it.each([
    [0.1, 202],
    [0.3, 1707],
  ])(
    "names the heat not taken while the bypass shuts after the last cooling water pump, from %f: about %i MJ",
    (part, size) => {
      const loop = atPower(part, 3600)
      for (const pump of [0, 1, 2, 3]) loop.switchCoolingWaterPump(pump, false)
      for (let i = 0; i < 600; i++) loop.step(0.1, part * 3411)
      const { secondaryEnergy, bypassOpening } = loop.readout()

      expect(bypassOpening).toBe(0)
      expect(Math.abs(secondaryEnergy.uncooled - size)).toBeLessThan(size * 0.1)
      expect(Math.abs(gap(secondaryEnergy))).toBeLessThan(0.01)
    },
  )

  it("heats no feedwater when none flows", () => {
    const engine = createEngine()
    expect(engine.snapshot()).toMatchObject({ feedwaterFlow: 0, feedwaterHeating: 0 })
  })
})

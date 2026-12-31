/**
 * The turbine sections against docs/research/turbine-run-up.md, section 4: the balance of the generic four-loop
 * plant [H1, page A12]; and the extractions, separator and drain at full load against section 1 of
 * docs/research/extraction-steam-and-full-power.md. Published figures are whole kJ/kg and whole percent.
 */
import { describe, expect, it } from "vitest"
import {
  betweenPressure,
  expand,
  expandTurbine,
  HIGH_PRESSURE_EFFICIENCY,
  LOW_PRESSURE_EFFICIENCY,
} from "./turbine.ts"
import { saturatedSteam, steamWith } from "./steamTable.ts"
import { steam } from "./water/index.ts"

// kJ/kg and mass fraction: the difference allowed from a published figure
function expectWithin(actual: number, published: number, tolerance: number) {
  expect(Math.abs(actual - published)).toBeLessThanOrEqual(tolerance)
}

// 263 °C at 12.4 bar, behind the reheater of the published plant
function reheated() {
  const state = steam(263, 12.4)
  if (state === null) throw new Error("not steam")
  return { pressure: 12.4, enthalpy: state.enthalpy, entropy: state.entropy, moisture: 0 }
}

describe("published heat balance", () => {
  // The published inlet is dry steam of 2785 kJ/kg, 2.6 above IF97 saturation: the enthalpy is what counts
  it("high pressure turbine, 61.9 bar dry to 13.3 bar", () => {
    const inlet = steamWith(61.9, "enthalpy", 2785)
    const outlet = expand(inlet, 13.3, HIGH_PRESSURE_EFFICIENCY)
    expectWithin(inlet.moisture, 0, 0)
    expectWithin(outlet.enthalpy, 2568, 3)
    expectWithin(outlet.moisture, 0.11, 0.005)
  })

  it("low pressure turbine, 12.4 bar and 263 °C to 95 mbar", () => {
    const inlet = reheated()
    const outlet = expand(inlet, 0.095, LOW_PRESSURE_EFFICIENCY)
    expectWithin(inlet.enthalpy, 2963, 1)
    expectWithin(outlet.enthalpy, 2381, 5)
    expectWithin(outlet.moisture, 0.08, 0.005)
  })
})

// The flows of the research at full load, for each kg at the inlet
const FULL_BLEED = { highPressure: 236 / 1743, deaerator: 53 / 1743, lowPressure: 231 / 1743 }

describe("at full load, with the extractions", () => {
  const inlet = saturatedSteam(70)
  const { between, exhaust, drop, streams } = expandTurbine(inlet, 1743, 0.037, FULL_BLEED)
  const flow = (name: keyof typeof streams) => streams[name].flow * 1743

  it("has the states of the research", () => {
    expectWithin(streams.highPressureHeater.enthalpy, 2634, 3)
    expectWithin(between.pressure, 12.5, 0)
    expectWithin(between.enthalpy, 2535, 3)
    expectWithin(between.moisture, 0.126, 0.002)
    expectWithin(streams.separatorDrain.enthalpy, 807, 2)
    // Without the reheater: section 2 of the research, the separator only
    expectWithin(exhaust.moisture, 0.15, 0.005)
  })

  it("drains the separator and the low pressure turbine as the research does", () => {
    expectWithin(flow("separatorDrain"), 174, 3)
    expectWithin(flow("lowPressureDrain"), 90, 2)
    expectWithin(flow("exhaust"), 959, 4)
  })

  it("gives to the shaft what its streams do not carry away", () => {
    const flows = Object.values(streams)
    expect(flows.reduce((sum, stream) => sum + stream.flow, 0)).toBeCloseTo(1, 9)
    const carried = flows.reduce((sum, stream) => sum + stream.flow * stream.enthalpy, 0)
    expect(drop + carried).toBeCloseTo(inlet.enthalpy, 9)
  })
})

describe("pressure between the sections", () => {
  it("follows the flow", () => {
    expect(betweenPressure(1743, 0.085)).toBe(12.5)
    expect(betweenPressure(871.5, 0.085)).toBe(6.25)
  })

  it.each([0, 1e-9, 1])("is that of the condenser at %d kg/s", (flow) => {
    expect(betweenPressure(flow, 0.085)).toBe(0.085)
    const inlet = saturatedSteam(76.3)
    const { between, streams } = expandTurbine(inlet, flow, 0.085)
    expect(between).toEqual(expand(inlet, 0.085, HIGH_PRESSURE_EFFICIENCY))
    // Nothing to expand through behind the separator, so no water to drain
    expect(streams.lowPressureDrain.flow).toBe(0)
  })
})

describe("a section", () => {
  it.each([1, 2])("does nothing when the condenser is at or above %d bar of steam", (condenser) => {
    const inlet = saturatedSteam(1)
    const { between, exhaust, drop } = expandTurbine(inlet, 0, condenser)
    expect({ between, exhaust, drop }).toEqual({ between: inlet, exhaust: inlet, drop: 0 })
  })

  it("keeps the entropy without losses, and the enthalpy without any work", () => {
    const inlet = reheated()
    for (const pressure of [12, 5, 0.095]) {
      expect(expand(inlet, pressure, 1).entropy).toBeCloseTo(inlet.entropy, 8)
      expect(expand(inlet, pressure, 0).enthalpy).toBeCloseTo(inlet.enthalpy, 6)
    }
  })

  it("leaves superheated steam superheated after a small drop", () => {
    const outlet = expand(reheated(), 11, LOW_PRESSURE_EFFICIENCY)
    expect(outlet.moisture).toBe(0)
    expect(outlet.enthalpy).toBeGreaterThan(saturatedSteam(11).enthalpy)
    expect(steamWith(11, "entropy", outlet.entropy).enthalpy).toBeCloseTo(outlet.enthalpy, 6)
  })
})

describe("the expansion that is kept", () => {
  const bleed = { highPressure: 0.06, deaerator: 0.04, lowPressure: 0.08 }
  const inputs = { pressure: 70, flow: 1743, condenser: 0.085, bleed, share: 0.5 }
  const work = ({ pressure, flow, condenser, bleed, share }: typeof inputs) =>
    expandTurbine(saturatedSteam(pressure), flow, condenser, bleed, share)

  it("is given again for the same numbers", () => {
    expect(work(inputs)).toBe(work({ ...inputs, bleed: { ...bleed } }))
  })

  it.each([
    { pressure: 69 },
    { flow: 1700 },
    { condenser: 0.09 },
    { bleed: { ...bleed, highPressure: 0.05 } },
    { bleed: { ...bleed, deaerator: 0.03 } },
    { bleed: { ...bleed, lowPressure: 0.07 } },
    { share: 0.6 },
  ])("is worked out anew for %o, and the same as before when asked again", (change) => {
    const first = work(inputs)
    const other = work({ ...inputs, ...change })
    expect(other).not.toEqual(first)
    const again = work(inputs)
    expect(again).not.toBe(first)
    expect(again).toEqual(first)
  })
})

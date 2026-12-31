import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { SETTLED } from "../operators.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

const alarms = ({ log }: Snapshot) => log.filter(({ kind }) => kind !== "action").map(({ text }) => text)
const difference = (s: Snapshot) => s.coolantAverage - s.referenceTemperature

describe("edge: a turbine trip at 40 % turbine load with the bypass on temperature", () => {
  it("opens the bypass on the coolant temperature, half of it at 7.7 K, without a scram", () => {
    let before: Snapshot | undefined
    const after: Snapshot[] = []
    const { final } = runScenario(SCENARIOS["trip-on-temperature"], undefined, (s) => {
      if (s.plantTime === SETTLED) before = s
      if (s.plantTime > SETTLED) after.push(s)
    })
    const most = (read: (s: Snapshot) => number) => Math.max(...after.map(read))

    // Loaded with the selector on temperature and the coolant on the reference, the bypass stays shut
    expect(before).toMatchObject({ breakerClosed: true, scram: null, bypassSignal: "temperature" })
    expect(before?.turbineLoad).toBeCloseTo(40, 6)
    expect(before?.power).toBeCloseTo(41, 0)
    expect(before?.bypassOpening).toBe(0)
    expect(Math.abs(difference(before as Snapshot))).toBeLessThan(2.8)

    // Tripped, the reference is the no-load temperature
    expect(final).toMatchObject({ scram: null, turbineTripCause: "by hand", breakerClosed: false })
    expect(final.referenceTemperature).toBeCloseTo(291.7, 6)
    // At once, without arming: the valve is at its full speed in the first second
    expect(after[0]?.bypassOpening).toBeCloseTo(20, 6)
    expect(difference(after[0] as Snapshot)).toBeLessThan(7.7)
    // Past 7.7 K half of it trips open, where it stays without opening and shutting at the point
    const opened = after.findIndex((s) => s.bypassOpening >= 50)
    expect(opened).toBeGreaterThan(0)
    expect(opened).toBeLessThan(5)
    expect(difference(after[opened] as Snapshot)).toBeGreaterThanOrEqual(7.7)
    expect(after.slice(opened).filter((s) => s.bypassOpening !== 50)).toEqual([])
    expect(most((s) => s.bypassOpening)).toBe(50)

    // Measured: 10.8 K, 79.6 bar, the steam relief valve 51 % open at most and 40 % at the end, 161.0 bar in the pressurizer
    expect(difference(final)).toBeCloseTo(10.8, 0)
    expect(final.steamReliefValveOpening).toBeGreaterThan(30)
    expect(most((s) => s.steamPressure)).toBeLessThan(82.7)
    expect(most((s) => s.steamSafetyValvesOpen)).toBe(0)
    expect(most((s) => s.pressure)).toBeLessThan(165.5)
    // Measured: the reactor at 35.4 % after 15 minutes, on its temperature feedback alone
    expect(final.power).toBeCloseTo(35.4, 0)
    expect(final.steamGeneratorLevel).toBeGreaterThan(25.5)
    expect(alarms(final)).toContain("Alarm: Steam relief valve open")
    expect(alarms(final).filter((text) => text.startsWith("SCRAM"))).toEqual([])
  }, 120_000)
})

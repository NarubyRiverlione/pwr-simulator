import { describe, expect, it } from "vitest"
import { createRotor, rotorEnergyAt, rotorLossesAt } from "./rotor.ts"

const STEP = 0.1

// Seconds until the rotor, left to itself, is at or below a speed
function coastsTo(from: number, to: number): number {
  const rotor = createRotor(from)
  let steps = 0
  while (rotor.speed() > to) {
    rotor.run(STEP, 0)
    steps += 1
  }
  return steps * STEP
}

describe("the rotor", () => {
  it("holds 6 GJ at 3000 rpm and loses 18 MW there, 17.3 MW of it to windage", () => {
    expect(rotorEnergyAt(3000)).toBe(6000)
    expect(rotorEnergyAt(1500)).toBe(1500)
    expect(rotorLossesAt(3000)).toBeCloseTo(17.97, 2)
    expect(rotorLossesAt(1500)).toBeCloseTo(17.3 / 8 + 1 / 3, 6)
  })

  it("coasts down from 3000 rpm in about 80 minutes", () => {
    expect(coastsTo(3000, 2700) / 60).toBeCloseTo(1.2, 1)
    expect(coastsTo(3000, 600) / 60).toBeCloseTo(34, 0)
    expect(coastsTo(3000, 0) / 60).toBeGreaterThan(79)
    expect(coastsTo(3000, 0) / 60).toBeLessThan(83)
  })

  it("runs down from 5 rpm in 30 s", () => {
    expect(coastsTo(5, 0)).toBeGreaterThan(29.7)
    expect(coastsTo(5, 0)).toBeLessThan(30.3)
  })

  it.each([
    [3000, 0],
    [0, 40],
    [3000, 30],
  ])("counts the steam it takes as what it holds more and what it has lost, from %i rpm", (from, power) => {
    const rotor = createRotor(from)
    for (let i = 0; i < 6000; i++) rotor.run(STEP, power)
    const { stored, losses } = rotor.energy()

    expect(stored + losses).toBeCloseTo(power * 600, 6)
    expect(stored).toBeCloseTo(rotorEnergyAt(rotor.speed()) - rotorEnergyAt(from), 6)
  })
})

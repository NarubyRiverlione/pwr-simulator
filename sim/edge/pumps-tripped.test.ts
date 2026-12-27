import { describe, expect, it } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { LIMITS } from "../../src/engine/protection/limits.ts"
import { SCRAMS } from "../../src/engine/protection/scrams.ts"
import type { Readings } from "../../src/engine/protection/scrams.ts"
import { runScenario } from "../scenario.ts"
import { SCENARIOS } from "../scenarios.ts"

// The scrams whose condition stands, armed and not blocked: each of them would refuse the reset
function standing(snapshot: Snapshot): string[] {
  const arming = {
    power: snapshot.power,
    blockedScrams: new Set(snapshot.blockedScrams),
    atWorkingPressure: true,
  }
  const readings = snapshot as unknown as Readings
  return SCRAMS.filter(({ id, trips }) => !arming.blockedScrams.has(id) && trips(readings, arming)).map(
    ({ id }) => id,
  )
}

describe("edge: all pumps tripped at full power", () => {
  it("is scrammed on low flow, and delta T never refuses the reset on natural circulation", () => {
    const seconds: Snapshot[] = []
    const { final } = runScenario(SCENARIOS["pumps-tripped"], undefined, (snapshot, second) => {
      seconds[second] = snapshot
    })

    const scrams = final.log.filter((entry) => entry.kind === "scram").map(({ text }) => text)
    expect(scrams).toEqual(["SCRAM: coolant flow low"])

    // Measured: 33.86 K after 4 s, 1.7 K short of the scram
    const deltaT = seconds.map((snapshot) => snapshot.deltaT)
    const peak = Math.max(...deltaT)
    expect(peak).toBeCloseTo(33.86, 1)
    expect(deltaT.indexOf(peak)).toBe(4)
    expect(peak).toBeLessThan(LIMITS.deltaTScram.at)
    expect(seconds.filter((snapshot) => standing(snapshot).includes("overpower-delta-t"))).toEqual([])

    // The reset is refused for the rods only, and is accepted as soon as they are in
    const reset = final.log.find((entry) => entry.text === "Scram reset")
    expect(reset?.time).toBe(4)
    const refusals = new Set(
      seconds.flatMap(({ status }) => status.filter((text) => text.startsWith("Scram reset"))),
    )
    expect([...refusals]).toEqual(["Scram reset refused: rods not all in"])
    // Low flow stands only while power is above 10 %, which is over before the rods are in
    expect(seconds.flatMap((snapshot, second) => standing(snapshot).map((id) => `${id} ${second}`))).toEqual([
      "flow-low 2",
      "flow-low 3",
    ])
    expect(final.scram).toBeNull()
    expect(Object.values(final.rods).flat()).toEqual(Array(15).fill(0))

    // Clearly past the peak and still falling at the end, on natural circulation
    expect(final.flow).toBeCloseTo(4, 0)
    expect(final.deltaT).toBeLessThan(15)
    expect(final.deltaT).toBeLessThan((seconds[240] as Snapshot).deltaT)
  }, 60_000)
})

/**
 * The plant bands at about 30 %, the power the golden runs raise to until the turbine (ADR 0012). Centres follow the
 * model: 1023 MW from the core and 14 MW from the pumps, with the bypass holding 76.3 bar of steam (ADR 0013), so
 * coolant 6.9 K above its 291.7 °C (150 MW/K), 11.1 K across the core and fuel 162 K above (6.3 MW/K). Widths are
 * those of the full power targets of the spec, which wait for epic 3.
 */
import { expect } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { RAISED_POWER } from "../operators.ts"

export const expectRaisedPower = ({ power }: Snapshot) =>
  expect(Math.abs(power - RAISED_POWER)).toBeLessThan(1)

export function expectRaisedPlant(snapshot: Snapshot) {
  expect(Math.abs(snapshot.coolantAverage - 299)).toBeLessThanOrEqual(2)
  expect(Math.abs(snapshot.hotLeg - 304)).toBeLessThanOrEqual(4)
  expect(Math.abs(snapshot.coldLeg - 293)).toBeLessThanOrEqual(4)
  expect(Math.abs(snapshot.steamPressure - 76.3)).toBeLessThanOrEqual(1)
  expect(Math.abs(snapshot.fuel - 461)).toBeLessThanOrEqual(50)
}

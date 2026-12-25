/**
 * The plant bands at about 30 %, the power the golden runs raise to until the turbine (ADR 0012). Centres follow the
 * model: 1023 MW from the core and 14 MW from the pumps, so 74.2 bar of steam (ADR 0006: 76 to 70 bar with the load),
 * coolant 6.9 K above its 289.8 °C (150 MW/K), 11.1 K across the core and fuel 162 K above (6.3 MW/K). Widths are
 * those of the full power targets of the spec, which wait for epic 3.
 */
import { expect } from "vitest"
import type { Snapshot } from "../../src/engine/index.ts"
import { RAISED_POWER } from "../operators.ts"

export const expectRaisedPower = ({ power }: Snapshot) =>
  expect(Math.abs(power - RAISED_POWER)).toBeLessThan(1)

export function expectRaisedPlant(snapshot: Snapshot) {
  expect(Math.abs(snapshot.coolantAverage - 297)).toBeLessThanOrEqual(2)
  expect(Math.abs(snapshot.hotLeg - 302)).toBeLessThanOrEqual(4)
  expect(Math.abs(snapshot.coldLeg - 291)).toBeLessThanOrEqual(4)
  expect(Math.abs(snapshot.steamPressure - 74.2)).toBeLessThanOrEqual(1)
  expect(Math.abs(snapshot.fuel - 459)).toBeLessThanOrEqual(50)
}

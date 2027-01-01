/**
 * The plant bands at about 30 %, the power the golden runs raise to until the turbine (ADR 0012). Centres follow the
 * model: 1023 MW from the core and 14 MW from the pumps, with the bypass holding 76.3 bar of steam (ADR 0013), so
 * coolant 6.9 K above its 291.7 °C (150 MW/K), 11.1 K across the core and fuel 162 K above (6.3 MW/K). Widths are
 * those of the full power targets of the spec, which wait for epic 3.
 */
import { expect } from "vitest"
import { FULL_POWER_MW } from "../../src/engine/core/core.ts"
import type { Snapshot } from "../../src/engine/index.ts"
import { atPressure } from "../../src/engine/saturation.ts"
import { tabledFeedwaterEnthalpy } from "../../src/engine/feedwater.ts"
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

// kg/s of steam at full load: 3425 MW, 70 bar, feedwater at 227 °C (docs/research/steam-and-bypass.md)
const FULL_LOAD_STEAM = 1908

// Reactor power follows the steam taken. The extra heat is what all the steam takes after less what it took before, each
// kg from the feedwater of its flow to steam at its pressure: about 215 kg/s × 2.32 MJ/kg less 153 kg/s × 2.32 MJ/kg =
// 145 MW, 4.2 % of full power. The width covers the decay heat of the extra power, about 6 % of it (0.2 points), which
// builds up over days while the neutron level stands in for it
export function expectPowerToFollowSteam(before: Snapshot, after: Snapshot) {
  const more = after.steamFlow - before.steamFlow
  expect(Math.abs((more / FULL_LOAD_STEAM) * 100 - 3.3)).toBeLessThanOrEqual(0.1)
  // On the bypass the feedwater is as warm as the deaerator, 105 °C
  const carried = ({ steamFlow, steamPressure }: Snapshot) =>
    (steamFlow * (atPressure(steamPressure).steamEnthalpy - tabledFeedwaterEnthalpy(105))) / 1000
  const heat = ((carried(after) - carried(before)) / FULL_POWER_MW) * 100
  expect(Math.abs(after.power - before.power - heat)).toBeLessThanOrEqual(0.3)
}

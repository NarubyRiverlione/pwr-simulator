/**
 * The condition of the alarm the pressurizer raises: a pressurizer relief or safety valve open. Its life cycle, and every
 * other alarm, is in protection/.
 */
import type { Alarm } from "./presets.ts"

export const VALVE_ALARM = "pressurizer-valve-open"

export type Conditions = {
  readonly pressurizerReliefValvesOpen: boolean
  readonly pressurizerSafetyValvesOpen: boolean
}

export function activeAlarms({
  pressurizerReliefValvesOpen,
  pressurizerSafetyValvesOpen,
}: Conditions): Alarm[] {
  return pressurizerReliefValvesOpen || pressurizerSafetyValvesOpen ? [{ id: VALVE_ALARM, state: "new" }] : []
}

/**
 * The alarms that are on, from the conditions of the plant. So far an alarm is new while its condition holds and gone
 * when it ends; acknowledge and the rest of the life cycle come with the annunciator (issue #22).
 */
import type { Alarm } from "./presets.ts"

export const VALVE_ALARM = "relief-or-safety-valve-open"

export type Conditions = {
  readonly reliefValvesOpen: boolean
  readonly safetyValvesOpen: boolean
}

export function activeAlarms({ reliefValvesOpen, safetyValvesOpen }: Conditions): Alarm[] {
  return reliefValvesOpen || safetyValvesOpen ? [{ id: VALVE_ALARM, state: "new" }] : []
}

/**
 * The condition of the alarm the pressurizer raises: a relief or safety valve open. Its life cycle, and every
 * other alarm, is in protection/.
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

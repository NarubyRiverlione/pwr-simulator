/**
 * Which part of the plant diagram each alarm belongs to, and the lamp state that gives a part. A new alarm
 * does not type check until it has a part here.
 */
import type { AlarmId, AlarmState, Snapshot } from "../engine/index.ts"

export type Part = "reactor" | "pressurizer" | "pumps" | "residualHeatRemoval" | "steamGenerator"

const ALARM_PARTS: Readonly<Record<AlarmId, Part>> = {
  scram: "reactor",
  "short-period": "reactor",
  "coolant-cold": "reactor",
  "power-high": "reactor",
  "count-rate-rising": "reactor",
  "margin-low": "reactor",
  "pressure-low": "pressurizer",
  "pressure-high": "pressurizer",
  "flow-low": "pumps",
  "relief-or-safety-valve-open": "pressurizer",
}

// The most urgent first: new, then cleared and still waiting for the operator, then acknowledged
const URGENCY: readonly AlarmState[] = ["new", "cleared", "acknowledged"]

export function partLamp(part: Part, alarms: Snapshot["alarms"]): AlarmState | "off" {
  const states = alarms.filter(({ id }) => ALARM_PARTS[id] === part).map(({ state }) => state)
  return URGENCY.find((state) => states.includes(state)) ?? "off"
}

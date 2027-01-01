/**
 * Which part of the plant diagrams each alarm belongs to, and the lamp state that gives a part. A new alarm
 * does not type check until it has a part here. Also which alarms light red; the rest light yellow-orange.
 */
import type { AlarmId, AlarmState, Snapshot } from "../engine/index.ts"

export type Part =
  | "reactor"
  | "pressurizer"
  | "pumps"
  | "residualHeatRemoval"
  | "steamGenerator"
  | "bypass"
  | "condenser"
  | "hotwell"
  | "deaerator"
  | "feedPumps"
  | "turbine"

const ALARM_PARTS: Readonly<Record<AlarmId, Part>> = {
  scram: "reactor",
  "turbine-trip": "turbine",
  "short-period": "reactor",
  "coolant-cold": "reactor",
  "off-programme": "reactor",
  "power-high": "reactor",
  "startup-scram-near": "reactor",
  "count-rate-rising": "reactor",
  "cold-margin-low": "reactor",
  "delta-t-high": "reactor",
  "margin-low": "reactor",
  "pressure-low": "pressurizer",
  "pressure-high": "pressurizer",
  "flow-low": "pumps",
  "rhr-on": "residualHeatRemoval",
  "pressurizer-valve-open": "pressurizer",
  "bypass-near-limit": "bypass",
  "bypass-at-limit": "bypass",
  "steam-relief-open": "steamGenerator",
  "steam-safety-open": "steamGenerator",
  "steam-generator-low": "steamGenerator",
  "steam-generator-high": "steamGenerator",
  "condenser-pressure-high": "condenser",
  "hotwell-low": "hotwell",
  "hotwell-high": "hotwell",
  // The tank has no lamp of its own (ADR 0015)
  "tank-low": "hotwell",
  "deaerator-low": "deaerator",
  "deaerator-high": "deaerator",
  "feed-pumps-tripped": "feedPumps",
  "exhaust-moisture-high": "turbine",
  "lube-oil-low": "turbine",
  "turning-gear-tripped": "turbine",
  "gland-seal-lost": "turbine",
}

// As serious as a scram. A choice of the board: the engine has no severity
const CRITICAL: ReadonlySet<AlarmId> = new Set([
  "scram",
  "turbine-trip",
  "pressurizer-valve-open",
  "steam-safety-open",
  "margin-low",
])

export const isCritical = (id: AlarmId): boolean => CRITICAL.has(id)

export function partCritical(part: Part, alarms: Snapshot["alarms"]): boolean {
  return alarms.some(({ id }) => ALARM_PARTS[id] === part && isCritical(id))
}

// The most urgent first: new, then cleared and still waiting for the operator, then acknowledged
const URGENCY: readonly AlarmState[] = ["new", "cleared", "acknowledged"]

export function mostUrgent(alarms: Snapshot["alarms"]): AlarmState | "off" {
  return URGENCY.find((urgent) => alarms.some(({ state }) => state === urgent)) ?? "off"
}

export function partLamp(part: Part, alarms: Snapshot["alarms"]): AlarmState | "off" {
  return mostUrgent(alarms.filter(({ id }) => ALARM_PARTS[id] === part))
}

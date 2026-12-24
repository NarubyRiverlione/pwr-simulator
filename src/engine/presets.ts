/**
 * The three start presets (ADR 0003, spec: presets): where the plant starts from. Modules make the values live.
 */

import { solveCritical } from "./core/critical.ts"
import { PUMP_COUNT, PUMP_HEAT_MW } from "./loop.ts"
import type { Alarm } from "./protection/alarms.ts"
import type { ScramId } from "./protection/scrams.ts"
import { steamGeneratorConductance, workingTemperature } from "./steamGenerator.ts"

export type PresetId = "cold-shutdown" | "hot-standby" | "critical"

export const PRESET_NAMES: Readonly<Record<PresetId, string>> = {
  "cold-shutdown": "Cold shutdown",
  "hot-standby": "Hot standby",
  critical: "Critical",
}

export type Bank = "A" | "B" | "C" | "D" | "SA" | "SB" | "SC" | "SD" | "SE"

export type { Alarm } from "./protection/alarms.ts"

export type PlantState = {
  // Percent withdrawn per rod group of each bank
  readonly rods: Readonly<Record<Bank, readonly number[]>>
  // Temperatures in °C
  readonly coolantAverage: number
  readonly hotLeg: number
  readonly coldLeg: number
  readonly fuel: number
  // Primary pressure in bar
  readonly pressure: number
  // Reactor power and decay heat in percent of full power
  readonly power: number
  readonly decayHeat: number
  readonly pumps: readonly boolean[]
  readonly residualHeatRemoval: boolean
  readonly pressureControl: boolean
  // Energy since the preset was loaded in MJ, for the energy balance; no heat flows yet
  readonly energy: { readonly added: number; readonly removed: number; readonly stored: number }
  readonly alarms: readonly Alarm[]
  // Startup scrams blocked by hand
  readonly blockedScrams: readonly ScramId[]
}

function rods(shutdown: number, a: number, b: number, c: number, d: number): PlantState["rods"] {
  return {
    A: [a, a],
    B: [b, b],
    C: [c, c],
    D: [d, d],
    SA: [shutdown, shutdown],
    SB: [shutdown, shutdown],
    SC: [shutdown],
    SD: [shutdown],
    SE: [shutdown],
  }
}

function atRest(temperature: number): Pick<PlantState, "coolantAverage" | "hotLeg" | "coldLeg" | "fuel"> {
  return { coolantAverage: temperature, hotLeg: temperature, coldLeg: temperature, fuel: temperature }
}

const COMMON = {
  decayHeat: 0,
  pressureControl: true,
  energy: { added: 0, removed: 0, stored: 0 },
  alarms: [],
  blockedScrams: [],
}

// The hot presets rest on the steam generator: as far above its working temperature as passes the pump heat on
const PUMP_HEAT = PUMP_COUNT * PUMP_HEAT_MW
const HOT_STANDBY_COOLANT = workingTemperature(PUMP_HEAT) + PUMP_HEAT / steamGeneratorConductance(1)

const HOT = {
  ...COMMON,
  ...atRest(HOT_STANDBY_COOLANT),
  pressure: 155,
  pumps: [true, true, true, true],
  residualHeatRemoval: false,
}

export const PRESETS: Readonly<Record<PresetId, PlantState>> = {
  "cold-shutdown": {
    ...COMMON,
    ...atRest(50),
    rods: rods(0, 0, 0, 0, 0),
    pressure: 26,
    power: 0,
    pumps: [false, false, false, false],
    residualHeatRemoval: true,
  },
  "hot-standby": { ...HOT, rods: rods(0, 0, 0, 0, 0), power: 0 },
  // Bank C is solved for zero reactivity
  critical: {
    ...HOT,
    rods: solveCritical({ ...HOT, rods: rods(100, 100, 87, 0, 0) }, "C"),
    power: 0.001,
    blockedScrams: ["source-range"],
  },
}

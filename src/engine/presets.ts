/**
 * The start presets (ADR 0003, spec: presets): where the plant starts from. Modules make the values live.
 */

import { FULL_POWER_MW } from "./core/core.ts"
import { BYPASS_SETPOINT } from "./bypass.ts"
import { TANK_VOLUME } from "./hotwell.ts"
import { solveCritical, solveCriticalInSequence } from "./core/critical.ts"
import { DECAY_SHARE } from "./core/decayHeat.ts"
import { leftBy } from "./core/powerHistory.ts"
import type { PowerHistory } from "./core/powerHistory.ts"
import { criticalBoron, REFERENCE_BORON_PPM } from "./core/reactivity.ts"
import { steadyIodineXenon } from "./core/xenon.ts"
import type { IodineXenon } from "./core/xenon.ts"
import { flowTarget, fuelConductance, PUMP_COUNT, PUMP_HEAT_MW } from "./loop.ts"
import { secondaryOnLoad } from "./onLoad.ts"
import { referenceTemperature } from "./reference.ts"
import type { Alarm } from "./protection/alarms.ts"
import type { ScramId } from "./protection/scrams.ts"
import type { StartUpFeedSwitch } from "./startUpFeedPump.ts"
import type { LubeOilSwitch } from "./turbineOil.ts"
import type { VacuumSwitch } from "./vacuum.ts"
import { atPressure } from "./saturation.ts"
import { steamGeneratorConductance } from "./steamGenerator.ts"

export type PresetId = "cold-shutdown" | "hot-standby" | "critical" | "power-1" | "power-10" | "power-100"

export const PRESET_NAMES: Readonly<Record<PresetId, string>> = {
  "cold-shutdown": "Cold shutdown",
  "hot-standby": "Hot standby",
  critical: "Critical",
  "power-1": "1 % power",
  "power-10": "10 % power",
  "power-100": "100 % power",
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
  // Boron concentration in the coolant in ppm; borating and diluting move it from the preset's value
  readonly boron: number
  // Iodine and xenon in the core, in pcm of the xenon they are or will become
  readonly iodine: number
  readonly xenon: number
  // What the reactor did before the preset was loaded; null is nothing
  readonly history: PowerHistory | null
  // rpm that the speed control holds off the 3000 rpm of its setting
  readonly speedOffset: number
  // Primary pressure in bar
  readonly pressure: number
  // Reactor power and decay heat in percent of full power
  readonly power: number
  readonly decayHeat: number
  readonly pumps: readonly boolean[]
  // The pumps of the condenser
  readonly coolingWaterPumps: readonly boolean[]
  readonly vacuumSwitches: readonly VacuumSwitch[]
  // The pumps between the hotwell and the deaerator
  readonly condensatePumps: readonly boolean[]
  // Percent of the narrow range in the steam generators; without it they start on the programmed level of the load
  readonly steamGeneratorLevel?: number
  // m³ in the condensate storage tank
  readonly tankContent: number
  readonly deaeratorHeating: boolean
  // The pumps between the deaerator and the steam generators, and the switch of the one from the storage tank
  readonly feedPumps: readonly boolean[]
  readonly startUpFeedSwitch: StartUpFeedSwitch
  readonly residualHeatRemoval: boolean
  // The oil pumps of the turbine
  readonly lubeOilSwitch: LubeOilSwitch
  readonly jackingOilPump: boolean
  readonly turningGear: boolean
  // Percent the turbine takes on the grid; 0 with the turbine tripped and the breaker open. A preset on load starts with
  // the turbine at 3000 rpm, the reheater on and the bypass shut in automatic on the coolant temperature
  readonly turbineLoad: number
  // Whether the gland steam valve is open
  readonly glandSteam: boolean
  // Whether the main steam isolation valves are open
  readonly isolationValves: boolean
  readonly pressureControl: boolean
  // Energy since the preset was loaded in MJ, for the energy balance; no heat flows yet
  readonly energy: { readonly added: number; readonly removed: number; readonly stored: number }
  readonly alarms: readonly Alarm[]
  // Startup scrams blocked by hand
  readonly blockedScrams: readonly ScramId[]
  // The scram the preset starts with, latched and seen
  readonly trippedBy?: ScramId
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
  boron: REFERENCE_BORON_PPM,
  decayHeat: 0,
  iodine: 0,
  xenon: 0,
  history: null,
  speedOffset: 0,
  turbineLoad: 0,
  // 85 % of the storage tank, so that it has room for what is rejected
  tankContent: 1445, // (A)
  pressureControl: true,
  energy: { added: 0, removed: 0, stored: 0 },
  alarms: [],
  blockedScrams: [],
}

// The hot presets rest on the steam generator, at the bypass setpoint: as far above its temperature as passes the heat on
const PUMP_HEAT = PUMP_COUNT * PUMP_HEAT_MW
const coolantPassing = (heat: number) =>
  atPressure(BYPASS_SETPOINT).temperature + heat / steamGeneratorConductance(1)

const HOT = {
  ...COMMON,
  ...atRest(coolantPassing(PUMP_HEAT)),
  pressure: 155,
  pumps: [true, true, true, true],
  coolingWaterPumps: [true, true, true, true],
  vacuumSwitches: ["on", "on", "standby"] as const,
  condensatePumps: [true, false, false],
  deaeratorHeating: true,
  // Up to 1 % the start-up feed pump feeds; its flow, and the opening of the valve above that, follow from the steam
  feedPumps: [false, false],
  startUpFeedSwitch: "on" as const,
  residualHeatRemoval: false,
  lubeOilSwitch: "on" as const,
  jackingOilPump: true,
  turningGear: true,
  glandSteam: true,
  isolationValves: true,
}

// The state with the boron that makes it critical: its rods stand on whole steps, so a fraction of a ppm makes up the rest
const balanced = (state: PlantState): PlantState => ({ ...state, boron: criticalBoron(state) })

// Critical and steady as after a long run at this percent of full power, with the decay heat, iodine and xenon that go
// with it. The rods are solved without xenon and the boron with it, as if it had been diluted against it. On the bypass
// the coolant is as warm as the heat asks of it
function atPower(
  power: number,
  blockedScrams: readonly ScramId[],
  coolant = coolantPassing(PUMP_HEAT + (power / 100) * FULL_POWER_MW),
): PlantState {
  const fromCore = (power / 100) * FULL_POWER_MW
  const fuel = coolant + fromCore / fuelConductance(1)
  const state = { ...HOT, ...atRest(coolant), fuel, rods: rods(100, 0, 0, 0, 0) }
  return balanced({
    ...state,
    rods: solveCriticalInSequence(state),
    ...steadyIodineXenon(power / 100),
    power,
    decayHeat: power * DECAY_SHARE,
    blockedScrams,
  })
}

// On the turbine at full load the coolant is on its reference temperature, and the reactor makes what the steam
// generators then pass on: 100 % within a few hundredths
function atFullLoad(): PlantState {
  const coolant = referenceTemperature(100)
  const { heat } = secondaryOnLoad(100, coolant, HOT.vacuumSwitches)
  const power = ((heat - PUMP_HEAT) / FULL_POWER_MW) * 100
  return {
    ...atPower(power, ["source-range", "intermediate-range", "power-range-low"], coolant),
    turbineLoad: 100,
    lubeOilSwitch: "standby",
    // Full load takes two condensate pumps and both feed pumps
    condensatePumps: [true, true, false],
    feedPumps: [true, true],
    startUpFeedSwitch: "standby",
  }
}

export const PRESETS: Readonly<Record<PresetId, PlantState>> = {
  "cold-shutdown": {
    ...COMMON,
    ...atRest(50),
    rods: rods(0, 0, 0, 0, 0),
    pressure: 26,
    power: 0,
    pumps: [false, false, false, false],
    coolingWaterPumps: [false, false, false, false],
    vacuumSwitches: ["off", "off", "off"],
    condensatePumps: [false, false, false],
    // Low: the operator fills them with the start-up feed pump
    steamGeneratorLevel: 5, // (A)
    // So it starts tripped on that level
    trippedBy: "level-low",
    // Full: filling the steam generators makes the room
    tankContent: TANK_VOLUME,
    deaeratorHeating: false,
    feedPumps: [false, false],
    startUpFeedSwitch: "off",
    residualHeatRemoval: true,
    lubeOilSwitch: "off",
    jackingOilPump: false,
    turningGear: false,
    glandSteam: false,
    isolationValves: false,
  },
  "hot-standby": { ...HOT, rods: rods(0, 0, 0, 0, 0), power: 0 },
  // Bank C is solved for zero reactivity
  critical: balanced({
    ...HOT,
    rods: solveCritical({ ...HOT, rods: rods(100, 100, 87, 0, 0) }, "C"),
    power: 0.001,
    blockedScrams: ["source-range"],
  }),
  // The two other startup scrams can only be blocked above 10 %
  "power-1": atPower(1, ["source-range"]),
  "power-10": {
    ...atPower(10, ["source-range"]),
    feedPumps: [true, false],
    startUpFeedSwitch: "standby",
  },
  "power-100": atFullLoad(),
}

const HISTORY_PRESETS: readonly PresetId[] = ["cold-shutdown", "hot-standby", "critical"]

// The power presets are as after a long run at their own power, so they take no other history
export const takesHistory = (id: PresetId) => HISTORY_PRESETS.includes(id)

// At rest with the decay heat of its history: the fuel as much warmer than the coolant as passes the heat on, and a hot
// coolant as much above the steam generator. A cold one is held by residual heat removal. Critical keeps its rods and
// gets the boron for its xenon, as if it had been diluted against it
function afterHistory(id: PresetId, history: PowerHistory): PlantState {
  const preset = PRESETS[id]
  const left = leftBy(history)
  const decayMw = (left.decayHeat / 100) * FULL_POWER_MW
  const coolant = preset.residualHeatRemoval ? preset.coolantAverage : coolantPassing(PUMP_HEAT + decayMw)
  const fuel = coolant + decayMw / fuelConductance(flowTarget(preset.pumps.filter(Boolean).length))
  const state = { ...preset, ...atRest(coolant), fuel, ...left, history }
  return id === "critical" ? balanced(state) : state
}

export type Start = {
  readonly history?: PowerHistory
  // In place of those that belong to the preset or its history
  readonly iodineXenon?: IodineXenon
  // In place of 0, drawn by the board (ADR 0022)
  readonly speedOffset?: number
}

// A preset with another past than its own. With other iodine and xenon a power preset is balanced anew with its boron,
// so it stays critical and steady; the others keep theirs
export function presetState(id: PresetId, { speedOffset = 0, ...past }: Start = {}): PlantState {
  return { ...stateWithPast(id, past), speedOffset }
}

function stateWithPast(id: PresetId, { history, iodineXenon }: Start): PlantState {
  const preset = history && takesHistory(id) ? afterHistory(id, history) : PRESETS[id]
  if (iodineXenon === undefined) return preset
  const state = { ...preset, ...iodineXenon }
  return id.startsWith("power-") ? balanced(state) : state
}

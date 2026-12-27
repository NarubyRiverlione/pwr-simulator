/**
 * PROTOTYPE, throwaway: stand-in condensate, deaerator and feedwater beside the real engine (ADR 0015). It reads the
 * snapshot (steam flow, condenser temperature, plant time) and never acts on it: the engine keeps its automatic
 * feedwater, so the hotwell, the steam pressure and the session end do not follow what is done here.
 */
import { useSyncExternalStore } from "react"
import type { Snapshot } from "../../engine/index.ts"

export type Valve = "auto" | "open" | "shut"
export type Plant = {
  condensate: boolean[]
  feed: boolean[]
  startUp: boolean
  // kg/s asked of the start-up feed pump, and percent open of the feedwater valve
  startUpDemand: number
  valve: number
  deaeratorValve: Valve
  heating: boolean
  // kg and °C in the deaerator, kg of water in the four steam generators
  deaerator: number
  temperature: number
  water: number
  // Steam flow against that of full load, lagged
  load: number
  // °C after the high pressure heater
  heated: number
  condensateFlow: number
  mainFlow: number
  startUpFlow: number
  // MW of both heaters
  heat: number
  // Epic 3, a dummy for the overview
  turbine: boolean
}

const FULL = 1908
export const FULL_VALVE = 1.2 * FULL
export const START_UP_FULL = 30
const DEAERATOR = 500_000
const clamp = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)

// Antoine, good enough to look at: °C at this pressure in bar, and back
export const boiling = (bar: number) => 1810.94 / (8.14019 - Math.log10(bar * 750.06)) - 244.485
export const pressureOf = (p: Plant) =>
  p.temperature < 100 ? 1.013 : 10 ** (8.14019 - 1810.94 / (p.temperature + 244.485)) / 750.06

export const programmed = (load: number) => 33 + 11 * clamp(load / 0.2, 0, 1)
const massAt = (load: number) => 4000 * (55 - 10 * clamp(load, 0, 1))
export const levelOf = (p: Plant) => clamp(programmed(p.load) + (p.water - massAt(p.load)) / 4 / 500, 0, 100)
export const deaeratorLevel = (p: Plant) => (p.deaerator / DEAERATOR) * 100
export const feedFlow = (p: Plant) => p.mainFlow + p.startUpFlow
export const feedTemperature = (p: Plant) =>
  feedFlow(p) === 0 ? p.heated : (p.mainFlow * p.heated + p.startUpFlow * 12) / feedFlow(p)

const curve = (load: number) => clamp(load > 0 ? boiling(26.5 * load) : 30, 30, 227)

function fresh(s: Snapshot): Plant {
  const load = s.steamFlow / FULL
  const base: Plant = {
    condensate: [false, false, false],
    feed: [false, false],
    startUp: false,
    startUpDemand: 0,
    valve: 0,
    deaeratorValve: "auto",
    heating: false,
    deaerator: DEAERATOR / 2,
    temperature: 12,
    water: massAt(load),
    load,
    heated: 12,
    condensateFlow: 0,
    mainFlow: 0,
    startUpFlow: 0,
    heat: 0,
    turbine: false,
  }
  if (s.preset === "cold-shutdown") return base
  const warm = { ...base, condensate: [true, false, false], heating: true, temperature: 105, heated: 105 }
  if (s.steamFlow <= START_UP_FULL)
    return { ...warm, startUp: true, startUpDemand: Math.round(s.steamFlow * 10) / 10 }
  const valve = Math.round((s.steamFlow / FULL_VALVE) * 1000) / 10
  return { ...warm, feed: [true, false], valve, heated: Math.max(105, curve(load)) }
}

let plant: Plant | null = null
let last = { time: Number.POSITIVE_INFINITY, preset: "" }
const listeners = new Set<() => void>()
const set = (next: Plant) => {
  plant = next
  for (const listener of listeners) listener()
}
// For a check outside the board
export const peek = () => plant
export const change = (part: Partial<Plant>) => plant && set({ ...plant, ...part })
export const usePlant = (s: Snapshot) =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => {
      plant ??= fresh(s)
      return plant
    },
  )

export const SITUATIONS: Readonly<Record<string, () => void>> = {
  "Feed pumps lost": () => change({ feed: [false, false], startUp: false }),
  "Condensate pumps lost": () => change({ condensate: [false, false, false] }),
  "Level low": () => plant && change({ water: massAt(plant.load) - 4 * 500 * (programmed(plant.load) - 21) }),
  "Level high": () =>
    plant && change({ water: massAt(plant.load) + 4 * 500 * (64 - programmed(plant.load)) }),
  "Turbine on/off": () => plant && change({ turbine: !plant.turbine }),
  "Deaerator low": () => change({ deaerator: DEAERATOR * 0.22 }),
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway
function step(p: Plant, s: Snapshot, dt: number): Plant {
  const load = p.load + (s.steamFlow / FULL - p.load) * (1 - Math.exp(-dt / 10))
  const pumps = (list: boolean[]) => list.filter(Boolean).length
  const full = levelOf(p) >= 100
  const mainFlow =
    p.deaerator <= 0 || full ? 0 : Math.min((p.valve / 100) * FULL_VALVE, pumps(p.feed) * 0.67 * FULL)
  const startUpFlow = p.startUp && !full ? p.startUpDemand : 0
  const level = deaeratorLevel(p)
  // Fully open 10 % below the normal level, and at rest open for what the feed pumps take
  const auto = clamp((50 - level) / 10 + mainFlow / (1.5 * FULL), 0, 1)
  const open = p.deaeratorValve === "auto" ? auto : p.deaeratorValve === "open" ? 1 : 0
  const condensateFlow = level >= 100 ? 0 : Math.min(open * 1.5 * FULL, pumps(p.condensate) * 0.5 * FULL)
  const mass = clamp(p.deaerator + (condensateFlow - mainFlow) * dt, 0, DEAERATOR)
  const arrived = condensateFlow * dt
  const mixed =
    (p.deaerator * p.temperature + arrived * s.condenserTemperature) / (p.deaerator + arrived || 1)
  const aim = Math.max(105, load > 0 ? boiling(7 * load) : 0)
  const wanted = (mass * 4.19 * Math.max(aim - mixed, 0)) / 1000 / (dt || 1)
  const given = p.heating && dt > 0 ? Math.min(wanted, load > 0.17 ? 1000 : 100) : 0
  const temperature = mass > 0 ? mixed + (given * 1000 * dt) / (mass * 4.19) : mixed
  const heated = p.heated + (Math.max(curve(load), temperature) - p.heated) * (1 - Math.exp(-dt / 60))
  return {
    ...p,
    load,
    mainFlow,
    startUpFlow,
    condensateFlow,
    deaerator: mass,
    temperature,
    heated,
    heat: dt > 0 ? given + (mainFlow * 4.3 * Math.max(heated - temperature, 0)) / 1000 : p.heat,
    water: Math.max(p.water + (mainFlow + startUpFlow - s.steamFlow) * dt, 0),
  }
}

// Follows the plant time of the engine; a new preset starts afresh
export function follow(s: Snapshot): void {
  if (plant === null || s.plantTime < last.time || s.preset !== last.preset) {
    last = { time: s.plantTime, preset: s.preset }
    // Two steps of 1 s, so that the flows and the heat are there while the clock stands still
    set(step(step(fresh(s), s, 1), s, 1))
    return
  }
  const dt = s.plantTime - last.time
  last.time = s.plantTime
  // Flows follow a switch at once, also while the clock stands still
  let next = step(plant, s, 0)
  for (let left = dt; left > 0; left -= 2) next = step(next, s, Math.min(left, 2))
  set(next)
}

export function warnings(p: Plant): string[] {
  return [
    ...(levelOf(p) < 25 ? ["Steam generator level low"] : []),
    ...(levelOf(p) > 60 ? ["Steam generator level high"] : []),
    ...(deaeratorLevel(p) < 30 ? ["Deaerator level low"] : []),
    ...(deaeratorLevel(p) > 70 ? ["Deaerator level high"] : []),
  ]
}

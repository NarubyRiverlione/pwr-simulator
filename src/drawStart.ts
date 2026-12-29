/**
 * The past a preset starts with on the board (ADR 0018): a random power history, one chosen on the landing page, none,
 * or what the hidden URL parameter `xenon` asks for. The draw is here, outside the engine, which has no randomness
 * (ADR 0001), and so are the ranges that the draw and "Choose" share.
 */
import { takesHistory } from "./engine/index.ts"
import type { Command, PowerHistory, PresetId, Start } from "./engine/index.ts"

export type Draw = (preset: PresetId) => Start

// Percent of full power before the scram, and hours since it; a cold plant has had time to cool down
export const POWER_RANGE = [30, 100] as const // (A)
const HOURS = [2, 72] as const // (A)
const COLD_HOURS = [12, 72] as const // (A)

export const hoursRange = (preset: PresetId) => (preset === "cold-shutdown" ? COLD_HOURS : HOURS)

export const NO_XENON: Start = { iodineXenon: { iodine: 0, xenon: 0 } }

export const HISTORY_KINDS = ["surprise", "choose", "none"] as const

// What a session is started with, as plain data. Power and hours count with "choose" only
export type SessionChoice = {
  readonly preset: PresetId
  readonly history: (typeof HISTORY_KINDS)[number]
  readonly power: number
  readonly hours: number
}

export const DEFAULT_CHOICE: SessionChoice = {
  preset: "cold-shutdown",
  history: "surprise",
  power: 100,
  hours: 24,
}

const within = (value: number, [low, high]: readonly [number, number]) => Math.min(Math.max(value, low), high)

// The chosen history, moved into the ranges of its preset: cold shutdown has a higher minimum of hours
export const chosenHistory = ({ preset, power, hours }: SessionChoice): PowerHistory => ({
  power: within(power, POWER_RANGE),
  hours: within(hours, hoursRange(preset)),
})

// The load of a choice. Without a past of its own it is drawn, as for any other load; a power preset takes no other
export function startCommand(choice: SessionChoice): Command {
  const load = { type: "loadPreset", preset: choice.preset } as const
  if (choice.history === "surprise" || !takesHistory(choice.preset)) return load
  return choice.history === "none" ? { ...load, ...NO_XENON } : { ...load, history: chosenHistory(choice) }
}

// Whole numbers, both ends included
const between = ([low, high]: readonly [number, number], random: () => number) =>
  low + Math.floor(random() * (high - low + 1))

const isHistory = (power: number, hours: number) =>
  power >= 0 && power <= 100 && hours >= 0 && Number.isFinite(hours)

// "80,6" is 80 % and 6 hours; null is what cannot be read
function fixedHistory(value: string): PowerHistory | null {
  const parts = value.split(",")
  const [power, hours] = parts.map((part) => (part.trim() === "" ? Number.NaN : Number(part)))
  if (parts.length !== 2 || power === undefined || hours === undefined) return null
  return isHistory(power, hours) ? { power, hours } : null
}

export function createDraw(search: string, random: () => number = Math.random): Draw {
  const asked = new URLSearchParams(search).get("xenon")
  if (asked === "off") return () => NO_XENON
  const fixed = asked === null ? null : fixedHistory(asked)
  return (preset) => {
    if (!takesHistory(preset)) return {}
    return {
      history: fixed ?? { power: between(POWER_RANGE, random), hours: between(hoursRange(preset), random) },
    }
  }
}

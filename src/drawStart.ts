/**
 * The past a preset starts with on the board (ADR 0018): a random power history, or what the hidden URL parameter
 * `xenon` asks for. The draw is here, outside the engine, which has no randomness (ADR 0001).
 */
import { takesHistory } from "./engine/index.ts"
import type { PowerHistory, PresetId, Start } from "./engine/index.ts"

export type Draw = (preset: PresetId) => Start

// Percent of full power before the scram, and hours since it; a cold plant has had time to cool down
const POWER = [30, 100] as const // (A)
const HOURS = [2, 72] as const // (A)
const COLD_HOURS = [12, 72] as const // (A)

const NO_XENON: Start = { iodineXenon: { iodine: 0, xenon: 0 } }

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
    const hours = preset === "cold-shutdown" ? COLD_HOURS : HOURS
    return { history: fixed ?? { power: between(POWER, random), hours: between(hours, random) } }
  }
}

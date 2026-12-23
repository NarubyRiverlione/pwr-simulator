/**
 * Where a session ends, because the model stops being true beyond it (ADR 0007). The end of a session is neither a
 * scram nor an alarm: nothing arms, blocks or acknowledges it, so it has its own table and not the one in LIMITS.
 */

// Average fuel temperature in °C, standing for the hottest spot melting (A)
const FUEL_LIMIT = 1400
// Primary pressure in bar
const PRESSURE_LIMIT = 190

export type SessionLimit = "boiling" | "fuel" | "pressure"

export type SessionEnd = {
  readonly limit: SessionLimit
  // Plant time in seconds
  readonly time: number
  // Coolant outlet temperature or average fuel temperature in °C, or primary pressure in bar
  readonly value: number
}

export const SESSION_LIMITS: Readonly<
  Record<SessionLimit, { readonly name: string; readonly unit: string }>
> = {
  boiling: { name: "Coolant boiling at the core outlet", unit: "°C" },
  fuel: { name: "Fuel temperature limit", unit: "°C" },
  pressure: { name: "Primary pressure limit", unit: "bar" },
}

// Pressure has a decimal, temperatures are whole
export const formatLimitValue = (limit: SessionLimit, value: number) =>
  `${value.toFixed(limit === "pressure" ? 1 : 0)} ${SESSION_LIMITS[limit].unit}`

export type EndReadings = {
  readonly coolantOutlet: number
  // K the coolant outlet is below boiling
  readonly marginToBoiling: number
  readonly fuel: number
  readonly pressure: number
}

// The limit reached, if any. Boiling comes first: it ends the session at once, not by way of the fuel temperature
export function reachedLimit(readings: EndReadings): Omit<SessionEnd, "time"> | null {
  const { coolantOutlet, marginToBoiling, fuel, pressure } = readings
  if (marginToBoiling <= 0) return { limit: "boiling", value: coolantOutlet }
  if (fuel >= FUEL_LIMIT) return { limit: "fuel", value: fuel }
  if (pressure >= PRESSURE_LIMIT) return { limit: "pressure", value: pressure }
  return null
}

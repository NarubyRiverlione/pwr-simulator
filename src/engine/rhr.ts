/**
 * Residual heat removal: cools the shut-down, depressurised reactor and holds its coolant at 50 °C (ADR 0006).
 */

// °C
const SETPOINT = 50
// MW
const CAPACITY = 30 // (A)
// Seconds in which a temperature error is worked off (A)
const TIME_CONSTANT = 600
// It can be switched on only below these: bar and °C
const MAX_PRESSURE = 30
const MAX_TEMPERATURE = 177

// Why it cannot be switched on, or null
export function residualHeatRemovalBlock(pressure: number, coolant: number): string | null {
  if (pressure >= MAX_PRESSURE) return `pressure not below ${MAX_PRESSURE} bar`
  if (coolant >= MAX_TEMPERATURE) return `coolant not below ${MAX_TEMPERATURE} °C`
  return null
}

// MW taken out: the heat going into the coolant, corrected for the distance to the setpoint
export function residualHeatRemovalPower(heatIn: number, coolant: number, loopCapacity: number): number {
  const wanted = heatIn + (loopCapacity * (coolant - SETPOINT)) / TIME_CONSTANT
  return Math.min(Math.max(wanted, 0), CAPACITY)
}

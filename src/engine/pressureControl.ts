/**
 * What acts on the pressurizer: the pressure programme, the heaters and spray that pressure control works, and the
 * pressurizer relief and safety valves, which act on their own (ADR 0006, spec: primary loop and pressurizer).
 */

// bar: the cold setpoint and the one at working temperature
export const COLD_SETPOINT = 26
export const HOT_SETPOINT = 155
// °C: the setpoint rises between these coolant temperatures, in a straight line (A)
const RISE_FROM = 177
const RISE_TO = 291

// kW
export const PROPORTIONAL_HEATERS = 414
export const BACKUP_HEATERS = 1380
// m³/s with the spray fully open
export const SPRAY_FLOW = 0.053

// bar from the setpoint, taken from the 155 bar values; the same at lower setpoints (A)
const PROPORTIONAL_FULL = -0.9
const PROPORTIONAL_OFF = 1.1
const BACKUP_ON = -1.6
const BACKUP_OFF = -1.1
const SPRAY_START = 1.8
const SPRAY_FULL = 5.3

export type Valves = { readonly relief: boolean; readonly safety: boolean }

// Valves of each kind, kg/s each, opening pressure in bar; they close again a little below it (A)
const RELIEF = { count: 2, flow: 26, opens: 162, closes: 161 }
const SAFETY = { count: 3, flow: 53, opens: 172.4, closes: 170.4 }

export function pressureSetpoint(coolant: number): number {
  const part = Math.min(Math.max((coolant - RISE_FROM) / (RISE_TO - RISE_FROM), 0), 1)
  return COLD_SETPOINT + part * (HOT_SETPOINT - COLD_SETPOINT)
}

// Fraction of the proportional heaters and of the spray that is on
export const proportionalOutput = (error: number) =>
  Math.min(Math.max((PROPORTIONAL_OFF - error) / (PROPORTIONAL_OFF - PROPORTIONAL_FULL), 0), 1)
export const sprayOutput = (error: number) =>
  Math.min(Math.max((error - SPRAY_START) / (SPRAY_FULL - SPRAY_START), 0), 1)

// The backup heaters keep their state between their two pressures
export function backupOutput(error: number, on: boolean): boolean {
  if (error <= BACKUP_ON) return true
  return error >= BACKUP_OFF ? false : on
}

const opened = (pressure: number, open: boolean, valve: typeof RELIEF) =>
  pressure >= valve.opens || (open && pressure >= valve.closes)

export function valvesAt(pressure: number, open: Valves): Valves {
  return { relief: opened(pressure, open.relief, RELIEF), safety: opened(pressure, open.safety, SAFETY) }
}

// kg/s of steam leaving through the open valves
export function dischargeFlow({ relief, safety }: Valves): number {
  return (relief ? RELIEF.count * RELIEF.flow : 0) + (safety ? SAFETY.count * SAFETY.flow : 0)
}

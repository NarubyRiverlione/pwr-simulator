/**
 * The air in the condenser and the three vacuum pumps that take it out (ADR 0014). Air is a mass that leaks in at a
 * rate that depends on whether the turbine glands are sealed (ADR 0020), up to the atmosphere. A running pump removes a volume of what is in the condenser, so the pull-down slows by
 * itself; none pulls the condenser pressure below the vapour pressure of its seal water. A pump on standby starts on a
 * rising pressure and then runs until the operator switches it, so its switch and whether it runs are two things. A step
 * of any length is the exact solution over it, so long steps stay stable.
 */
import { saturationPressure } from "./water/index.ts"

export const VACUUM_PUMP_COUNT = 3
// mbar, and the pressure that starts a pump on standby
export const ATMOSPHERE = 1013.25
export const STANDBY_START = 133
// m³ of steam space (A)
export const AIR_VOLUME = 7000 // (A)
// kg/s of air that leaks in, past sealed glands and past open ones (A)
export const AIR_LEAK = 0.02 // (A)
export const OPEN_GLAND_LEAK = 1.5 // (A)
// °C of the seal water, a few degrees above the sea; its heating is left out (A)
export const SEAL_WATER_TEMPERATURE = 17 // (A)
// s for all pumps to bring the air down by a factor of e, from 76 minutes to 68 mbar at a sister plant
const E_FOLD_SECONDS = 28 * 60
// m³/s that one pump removes
const PUMP_FLOW = AIR_VOLUME / (VACUUM_PUMP_COUNT * E_FOLD_SECONDS)
// J/(kg·K) of air
const GAS_CONSTANT = 287
const KELVIN = 273.15
const PASCAL_PER_MBAR = 100

export type VacuumSwitch = "off" | "standby" | "on"

// The steam side of the condenser: °C, and mbar of steam
export type SteamSide = { readonly temperature: number; readonly steam: number }

// mbar of this much air, and the kg that makes up a pressure, none below 0
const airPressure = (mass: number, temperature: number) =>
  (mass * GAS_CONSTANT * (temperature + KELVIN)) / AIR_VOLUME / PASCAL_PER_MBAR
const airMass = (mbar: number, temperature: number) => Math.max(mbar, 0) / airPressure(1, temperature)

// Pumps are numbered from 0
const isPump = (pump: number) => Number.isInteger(pump) && pump >= 0 && pump < VACUUM_PUMP_COUNT

const ALL_OFF: readonly VacuumSwitch[] = Array(VACUUM_PUMP_COUNT).fill("off")

// With a pump on, the air starts in balance with the leak; with all off, the condenser is full of it. Without switches
// there is none
export function createVacuum(
  start: readonly VacuumSwitch[] | undefined,
  { temperature, steam }: SteamSide,
  record?: (text: string) => void,
) {
  const switches = [...(start ?? ALL_OFF)]
  // Pumps that have started from standby
  const started = switches.map(() => false)
  const running = () => switches.map((position, pump) => position === "on" || started[pump] === true)
  const count = () => running().filter(Boolean).length
  const sealPressure = saturationPressure(SEAL_WATER_TEMPERATURE) * 1000
  const balance = (leak: number) => (leak * AIR_VOLUME) / (count() * PUMP_FLOW)
  const atStart = () => {
    if (!start) return 0
    if (count() === 0) return airMass(ATMOSPHERE - steam, temperature)
    return Math.max(balance(AIR_LEAK), airMass(sealPressure - steam, temperature))
  }
  let mass = atStart()

  const pumped = (dt: number, side: SteamSide, leak: number) => {
    const leaked = mass + leak * dt
    // The leak stops at the atmosphere
    const full = Math.max(mass, airMass(ATMOSPHERE - side.steam, side.temperature))
    if (count() === 0) return Math.max(mass, Math.min(leaked, full))
    const rate = (count() * PUMP_FLOW) / AIR_VOLUME
    const left = balance(leak) + (mass - balance(leak)) * Math.exp(-rate * dt)
    return Math.max(
      Math.min(left, full),
      Math.min(leaked, airMass(sealPressure - side.steam, side.temperature)),
    )
  }

  // Starts the pumps on standby once the condenser pressure has risen this far
  const startStandby = (side: SteamSide) => {
    if (side.steam + airPressure(mass, side.temperature) < STANDBY_START) return
    for (const [pump, position] of switches.entries()) {
      if (position !== "standby" || started[pump]) continue
      started[pump] = true
      record?.(`Vacuum pump ${pump + 1} started from standby`)
    }
  }

  return {
    step: (dt: number, side: SteamSide, sealed = true) => {
      mass = pumped(dt, side, sealed ? AIR_LEAK : OPEN_GLAND_LEAK)
      startStandby(side)
    },
    switchPump: (pump: number, position: VacuumSwitch): string | null => {
      if (!isPump(pump)) return `No vacuum pump ${pump + 1}`
      // Choosing the position it is in leaves a pump started from standby running
      if (switches[pump] === position) return null
      switches[pump] = position
      started[pump] = false
      return null
    },
    position: (pump: number) => switches[pump],
    airPressure: (at: number) => airPressure(mass, at),
    switches: () => [...switches],
    running,
  }
}

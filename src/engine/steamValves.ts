/**
 * The steam relief and safety valves to the atmosphere, on the steam line before the bypass valve (ADR 0013). Both act on
 * their own. The four relief valves are one, open as far as the steam pressure asks. The safety valves are five steps,
 * each a fifth of their flow; a step opens at once at its setting and stays open until the pressure has fallen 5 % below
 * it, so which steps are open is state. Every flow is in proportion to the absolute steam pressure.
 */
import { BYPASS_SETPOINT } from "./bypass.ts"

// bar at which the relief valves start to open, and at which they are fully open (A)
const RELIEF_OPENS = 78.6
const RELIEF_FULL = 80.6
// kg/s of the four relief valves fully open, at 76.3 bar
const RELIEF_RATED_FLOW = 4 * 74.9
const RELIEF_RATED_PRESSURE = BYPASS_SETPOINT
// bar at which each step of the safety valves opens; the last two (A)
const SAFETY_SETTINGS = [82.7, 83.5, 84.4, 85.3, 86.1] as const
// Part of its setting at which a step closes again (A)
const RESEAT = 0.95
// kg/s of all five steps together: full-load steam flow (A)
const SAFETY_RATED_FLOW = 1908
// bar at which that flow is rated: the first setting, the lowest at which a step opens, so no step passes less than its fifth when it opens (A)
const SAFETY_RATED_PRESSURE = SAFETY_SETTINGS[0]

// In the form of a limit of the protections, so that a scale draws both alike; no protection watches these
export type SteamPressureZone = {
  readonly gauge: "steamPressure"
  readonly level: "alarm" | "scram"
  readonly side: "above"
  // bar
  readonly at: number
}

// The zones of the steam pressure gauge: yellow from the relief valves, red from the first safety valve
export const STEAM_PRESSURE_ZONES: readonly SteamPressureZone[] = [
  { gauge: "steamPressure", level: "alarm", side: "above", at: RELIEF_OPENS },
  { gauge: "steamPressure", level: "scram", side: "above", at: SAFETY_SETTINGS[0] },
]

export type SteamValvesReadout = {
  // Percent open
  readonly steamReliefValveOpening: number
  // Steps of the safety valves that are open, 0 to 5
  readonly steamSafetyValvesOpen: number
  // Where the valves open
  readonly steamPressureZones: readonly SteamPressureZone[]
}

export function createSteamValves() {
  let relief = 0
  let open: readonly boolean[] = SAFETY_SETTINGS.map(() => false)
  const steps = () => open.filter(Boolean).length

  return {
    // Takes the steam pressure in bar, sets the valves and returns the kg/s they pass
    step: (pressure: number): number => {
      relief = Math.min(Math.max((pressure - RELIEF_OPENS) / (RELIEF_FULL - RELIEF_OPENS), 0), 1)
      open = SAFETY_SETTINGS.map(
        (setting, step) => pressure >= setting || (open[step] === true && pressure > setting * RESEAT),
      )
      return (
        relief * RELIEF_RATED_FLOW * (pressure / RELIEF_RATED_PRESSURE) +
        (steps() / SAFETY_SETTINGS.length) * SAFETY_RATED_FLOW * (pressure / SAFETY_RATED_PRESSURE)
      )
    },
    readout: (): SteamValvesReadout => ({
      steamReliefValveOpening: relief * 100,
      steamSafetyValvesOpen: steps(),
      steamPressureZones: STEAM_PRESSURE_ZONES,
    }),
  }
}

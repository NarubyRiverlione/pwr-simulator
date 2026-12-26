/**
 * The steam relief and safety valves to the atmosphere, on the steam line before the bypass valve (ADR 0013). Both act on
 * their own. The four relief valves are one, open as far as the steam pressure asks. The safety valves are five steps,
 * each with its own flow, rated at 3 % above its own setting (safety reports of the sister plants: research on the
 * condenser and hotwell, section 8). A step opens at once at its setting and stays open until the pressure has fallen
 * 5 % below it, so which steps are open is state. Every flow is in proportion to the absolute steam pressure.
 */
import { BYPASS_SETPOINT } from "./bypass.ts"

// bar at which the relief valves start to open, and at which they are fully open (A)
const RELIEF_OPENS = 78.6
const RELIEF_FULL = 80.6
// kg/s of the four relief valves fully open, at 76.3 bar
const RELIEF_RATED_FLOW = 4 * 74.9
const RELIEF_RATED_PRESSURE = BYPASS_SETPOINT
// psig at which each step of the safety valves opens, and the kg/s it passes, for the four steam lines together
const SAFETY_STEPS = [
  { setPsig: 1185, ratedFlow: 405 },
  { setPsig: 1197, ratedFlow: 416 },
  { setPsig: 1210, ratedFlow: 427 },
  { setPsig: 1222, ratedFlow: 441 },
  { setPsig: 1234, ratedFlow: 454 },
] as const
// The pressure at which a step passes its flow: 3 % above its setting, taken on the gauge pressure
const ACCUMULATION = 1.03
const ATMOSPHERE_PSI = 14.696
const BAR_PER_PSI = 0.0689476
// The same settings in bar, rounded as the board shows them
const SAFETY_SETTINGS = [82.7, 83.5, 84.4, 85.3, 86.1] as const
// Part of its setting at which a step closes again (A)
const RESEAT = 0.95
// kg/s of each step per bar of absolute steam pressure
const SAFETY_FLOW_PER_BAR = SAFETY_STEPS.map(
  ({ setPsig, ratedFlow }) => ratedFlow / ((setPsig * ACCUMULATION + ATMOSPHERE_PSI) * BAR_PER_PSI),
)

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
        SAFETY_FLOW_PER_BAR.reduce((sum, flow, step) => (open[step] ? sum + flow * pressure : sum), 0)
      )
    },
    readout: (): SteamValvesReadout => ({
      steamReliefValveOpening: relief * 100,
      steamSafetyValvesOpen: steps(),
      steamPressureZones: STEAM_PRESSURE_ZONES,
    }),
  }
}

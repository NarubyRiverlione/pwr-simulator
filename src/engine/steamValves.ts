/**
 * The steam relief and safety valves to the atmosphere, on the steam line before the bypass valve (ADR 0013). The four
 * relief valves are one: in automatic open as far as the steam pressure asks, in manual as far as the operator asks, at
 * once either way. No shut-off acts on them (ADR 0014). The safety valves act on their own. They are five steps,
 * each with its own flow, rated at 3 % above its own setting (safety reports of the sister plants: research on the
 * condenser and hotwell, section 8). A step opens at once at its setting and stays open until the pressure has fallen
 * 5 % below it, so which steps are open is state. Every flow is in proportion to the absolute steam pressure. At the
 * atmosphere and below, the relief valves pass nothing, whatever their opening; no air flows in. Just above it their
 * flow fades in, so that a heated plant that sits there passes a steady flow instead of switching it on and off.
 */
import { BYPASS_SETPOINT } from "./bypass.ts"
import { createKnobLog } from "./knobLog.ts"
import { ATMOSPHERE } from "./vacuum.ts"

// bar at which the relief valves start to open, and at which they are fully open (A)
export const STEAM_RELIEF_OPENS = 78.6
const RELIEF_FULL = 80.6
// kg/s of the four relief valves fully open, at 76.3 bar
const RELIEF_RATED_FLOW = 4 * 74.9
const RELIEF_RATED_PRESSURE = BYPASS_SETPOINT
// bar at and below which steam cannot leave to the atmosphere
const NO_FLOW_PRESSURE = ATMOSPHERE / 1000
// bar above it over which the relief flow fades in (A)
const FADE_IN = 0.001 // (A)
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
  { gauge: "steamPressure", level: "alarm", side: "above", at: STEAM_RELIEF_OPENS },
  { gauge: "steamPressure", level: "scram", side: "above", at: SAFETY_SETTINGS[0] },
]

export type SteamReliefMode = "automatic" | "manual"

export type SteamValvesReadout = {
  readonly steamReliefValveMode: SteamReliefMode
  // Percent open
  readonly steamReliefValveOpening: number
  // Steps of the safety valves that are open, 0 to 5
  readonly steamSafetyValvesOpen: number
  // Where the valves open
  readonly steamPressureZones: readonly SteamPressureZone[]
}

// Part open, 0 to 1, that the steam pressure in bar asks of the relief valves
const automaticOpening = (pressure: number) =>
  Math.min(Math.max((pressure - STEAM_RELIEF_OPENS) / (RELIEF_FULL - STEAM_RELIEF_OPENS), 0), 1)

// kg/s of the relief valves at this part open and steam pressure in bar
const reliefFlow = (opening: number, pressure: number) => {
  const faded = Math.min(Math.max((pressure - NO_FLOW_PRESSURE) / FADE_IN, 0), 1)
  return faded * opening * RELIEF_RATED_FLOW * (pressure / RELIEF_RATED_PRESSURE)
}

export function createSteamValves(record: (text: string) => void = () => undefined) {
  let mode: SteamReliefMode = "automatic"
  // 0 shut to 1 fully open; in manual what the operator asked for
  let relief = 0
  let open: readonly boolean[] = SAFETY_SETTINGS.map(() => false)
  const steps = () => open.filter(Boolean).length
  const log = createKnobLog(record)
  const reliefNow = () => relief

  return {
    // Takes the steam pressure in bar, sets the valves and returns the kg/s they pass
    step: (pressure: number): number => {
      if (mode === "automatic") relief = automaticOpening(pressure)
      open = SAFETY_SETTINGS.map(
        (setting, step) => pressure >= setting || (open[step] === true && pressure > setting * RESEAT),
      )
      return (
        reliefFlow(relief, pressure) +
        SAFETY_FLOW_PER_BAR.reduce((sum, flow, step) => (open[step] ? sum + flow * pressure : sum), 0)
      )
    },
    // To manual the relief valve keeps its opening; to automatic it follows the pressure in bar again at once
    setMode: (next: SteamReliefMode, pressure: number) => {
      if (next === mode) return
      log.release()
      mode = next
      if (mode === "automatic") relief = automaticOpening(pressure)
      record(`Steam relief valve ${mode}`)
    },
    // Answers with a refusal reason, or null when accepted. Held means a knob is still turning
    setOpening: (percent: number, held = false): string | null => {
      if (mode !== "manual") return "Steam relief opening refused: the valve is in automatic"
      if (!(percent >= 0 && percent <= 100)) return "Steam relief opening refused: not from 0 to 100 %"
      const apply = () => {
        relief = percent / 100
      }
      log.change(reliefNow, () => `Steam relief opening set to ${(relief * 100).toFixed(0)} %`, apply, held)
      return null
    },
    release: log.release,
    readout: (): SteamValvesReadout => ({
      steamReliefValveMode: mode,
      steamReliefValveOpening: relief * 100,
      steamSafetyValvesOpen: steps(),
      steamPressureZones: STEAM_PRESSURE_ZONES,
    }),
  }
}

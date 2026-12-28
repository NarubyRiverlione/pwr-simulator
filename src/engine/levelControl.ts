/**
 * Level control: what holds the steam generator level at its program (ADR 0016). It asks for one flow of feedwater for
 * both paths: the steam flow, plus more for each percent the level is under its program, plus the integral of that. The
 * level and the programmed level reach it with a lag, so that the steam flow leads and swell and shrink do not move the
 * flow the wrong way. It does not know who gives the flow: each path in automatic takes what the others leave.
 * Gain and times are those of Yonggwang 2.
 */
import { FULL_LOAD_STEAM } from "./feedwater.ts"

// kg/s for each percent the level is under its program
export const LEVEL_GAIN = 0.033 * FULL_LOAD_STEAM
// Seconds of the integral action, and of the lag on the level and on the programmed level
export const LEVEL_INTEGRAL_TIME = 200
const LEVEL_LAG = 5

export type LevelInputs = {
  // kg/s leaving the steam generators
  readonly steam: number
  // Percent of the narrow range
  readonly level: number
  readonly programmed: number
  // kg/s: the least and the most the paths together can give now
  readonly least: number
  readonly most: number
}

// Takes the level and the programmed level at the start. The integral starts at nothing, as the flows of a preset are in
// balance but for that of full power, where the steam flow has yet to rise to what the reactor makes
export function createLevelControl(level: number, programmed: number) {
  let lagged = { level, programmed }
  const proportional = () => LEVEL_GAIN * (lagged.programmed - lagged.level)
  // The flow to start from, until the next step makes the integral of it: the steam flow is known there
  let from: number | null = null
  let integral = 0

  return {
    // Starts again from the present flow, so that nothing jumps at a switch to automatic
    startFrom: (present: number) => {
      from = present
    },
    // kg/s asked for over the next dt seconds
    step: ({ steam, level, programmed, least, most }: LevelInputs, dt: number): number => {
      if (from !== null) {
        integral = from - steam - proportional()
        from = null
      }
      const share = dt / LEVEL_LAG
      lagged = {
        level: lagged.level + (level - lagged.level) * share,
        programmed: lagged.programmed + (programmed - lagged.programmed) * share,
      }
      const error = proportional()
      const asked = steam + error + integral
      // No winding up while no more or no less can be given and the error pushes further past it
      const pushing = (asked >= most && error > 0) || (asked <= least && error < 0)
      if (!pushing) integral += (error * dt) / LEVEL_INTEGRAL_TIME
      return asked
    },
  }
}

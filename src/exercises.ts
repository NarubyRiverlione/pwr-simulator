/**
 * The exercises of the landing page (#150): ready-made starts to try, each a title, a text and the choice of a session.
 * A text gives what happened, the goal and the chapter of the procedure to open, never the solution.
 */
import { DEFAULT_CHOICE } from "./drawStart.ts"
import type { SessionChoice } from "./drawStart.ts"

export type Exercise = {
  readonly title: string
  readonly text: string
  readonly choice: SessionChoice
}

const start = (choice: Partial<SessionChoice>): SessionChoice => ({ ...DEFAULT_CHOICE, ...choice })

export const FIRST_START_UP: Exercise = {
  title: "First start-up",
  text: "The plant is in hot standby and has not run before, so there is no xenon. Make the reactor critical. Open chapter 2 of the procedure, “Approach to critical”.",
  choice: start({ preset: "hot-standby", history: "none" }),
}

export const AT_THE_XENON_PEAK: Exercise = {
  title: "At the xenon peak",
  text: "The reactor scrammed 8 hours ago after a long run at 100\u00a0% power, and the xenon is near its peak. Make the reactor critical and keep it there while the xenon changes. Open chapter 2 of the procedure, “Approach to critical”.",
  choice: start({ preset: "hot-standby", history: "choose", power: 100, hours: 8 }),
}

export const CRITICAL_AT_THE_PEAK: Exercise = {
  title: "Critical at the peak",
  text: "The reactor is critical again 8 hours after a scram from 100\u00a0% power, and the xenon is near its peak. Raise to 1\u00a0% power, hold it for some hours and then leave the reactor safely shut down. Open chapter 3 of the procedure, “To 1\u00a0% power”.",
  choice: start({ preset: "critical", history: "choose", power: 100, hours: 8 }),
}

export const COLD_A_DAY_AND_A_HALF_LATER: Exercise = {
  title: "Cold, a day and a half later",
  text: "The plant is in cold shutdown, a day and a half after a scram from 100\u00a0% power. Heat it up and make the reactor critical. Open chapter 1 of the procedure, “Heat-up”, and then chapter 2, “Approach to critical”.",
  choice: start({ preset: "cold-shutdown", history: "choose", power: 100, hours: 36 }),
}

// In the order of the page
export const EXERCISES: readonly Exercise[] = [
  FIRST_START_UP,
  AT_THE_XENON_PEAK,
  CRITICAL_AT_THE_PEAK,
  COLD_A_DAY_AND_A_HALF_LATER,
]

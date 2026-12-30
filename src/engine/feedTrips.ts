/**
 * The trips of the feed pumps (ADR 0016): a high steam generator level stops both feed pumps and the start-up feed pump
 * and shuts the feedwater valve, a low deaerator level stops both feed pumps. A trip stands until the level is back at
 * its clearing point, and no pump it stops can be started while it does. The warning comes when a trip stops a running
 * pump, and stands as long as a cause does, and after that until one of the three pumps runs again.
 */
import { deaeratorLowTrips, levelHighTrips } from "./protection/limits.ts"

const LEVEL_HIGH = "steam generator level high"
const DEAERATOR_LOW = "deaerator level low"

type Levels = { readonly steamGenerator: number; readonly deaerator: number }

// Whether a feed pump runs, and whether the start-up feed pump does
type Running = { readonly feed: boolean; readonly startUp: boolean }

// Whether a trip that has just come stops a running pump
const stopsPump = (came: { high: boolean; low: boolean }, running: Running) =>
  (came.high && (running.feed || running.startUp)) || (came.low && running.feed)

export function createFeedTrips() {
  let high = false
  let low = false
  // What the warning names; null while there is no warning
  let warning: string | null = null

  // What stands now, null when nothing does
  const standing = () =>
    [high ? LEVEL_HIGH : null, low ? DEAERATOR_LOW : null].filter((cause) => cause !== null).join(", ") ||
    null

  // Sets which trips stand at these levels; says which have just come
  const trip = (levels: Levels) => {
    const came = { high: !high, low: !low }
    high = levelHighTrips(levels.steamGenerator, high)
    low = deaeratorLowTrips(levels.deaerator, low)
    came.high &&= high
    came.low &&= low
    return came
  }

  // Raises the warning, or once it is raised keeps it up to date until a pump runs and no cause stands
  const warn = (came: { high: boolean; low: boolean }, running: Running) => {
    if (stopsPump(came, running)) warning = standing()
    else if (warning !== null) warning = standing() ?? (running.feed || running.startUp ? null : warning)
  }

  return {
    // Takes the levels in percent and what runs; says which trips have just come
    step: (levels: Levels, running: Running) => {
      const came = trip(levels)
      warn(came, running)
      return came
    },
    // Why a feed pump cannot be started, or null
    feedBlock: standing,
    // Why the start-up feed pump cannot be started and the valve not opened, or null
    highBlock: () => (high ? LEVEL_HIGH : null),
    warning: () => warning,
  }
}

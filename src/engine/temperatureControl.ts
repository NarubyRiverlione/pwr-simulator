/**
 * What the bypass valve in automatic asks for on the coolant temperature (ADR 0023). The signal is how far the coolant
 * average is above the reference temperature, which with no turbine load is the no-load temperature. On load it opens in
 * proportion past a dead band; with the turbine tripped it has no dead band and a lower gain. At two points of each it
 * trips open, half the valve and then all of it, and lets go a little below the point, so that the valve does not flicker.
 */

type Settings = {
  // K of difference from which it opens in proportion
  readonly deadBand: number
  // Opening per K past the dead band
  readonly gain: number
  // K at which half the valve trips open, and at which all of it does
  readonly tripsAt: readonly [number, number]
}

export const LOAD_REJECTION: Settings = { deadBand: 2.8, gain: 0.068, tripsAt: [5.9, 9.1] }
export const TURBINE_TRIPPED: Settings = { deadBand: 0, gain: 0.032, tripsAt: [7.7, 15.4] }

// K below a trip-open point at which it lets go again
export const TRIP_RESET = 1 // (A)

export function createTemperatureControl() {
  let tripped = [false, false]
  let settings = LOAD_REJECTION

  const reset = () => {
    tripped = [false, false]
  }

  return {
    reset,
    // The opening asked for, 0 to 1, from K of difference. A trip of the other settings does not carry over
    asked: (difference: number, turbineTripped: boolean): number => {
      const next = turbineTripped ? TURBINE_TRIPPED : LOAD_REJECTION
      if (next !== settings) reset()
      settings = next
      tripped = settings.tripsAt.map(
        (point, i) => difference >= point || (tripped[i] === true && difference > point - TRIP_RESET),
      )
      const [half, whole] = tripped
      if (whole) return 1
      const proportional = Math.min(Math.max(settings.gain * (difference - settings.deadBand), 0), 1)
      return half ? Math.max(proportional, 0.5) : proportional
    },
  }
}

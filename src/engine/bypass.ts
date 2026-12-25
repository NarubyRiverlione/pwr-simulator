/**
 * The bypass valve to the condenser and its automatic controller (ADR 0013). The controller is proportional plus
 * integral on the steam pressure; its setpoint, its integral and the opening are state. The steam through the valve is
 * its opening times its rated flow, in proportion to the absolute steam pressure.
 */

// bar: the setpoint at the start, and the pressure at which the flow is rated (A)
export const BYPASS_SETPOINT = 76.3
// kg/s fully open at the rated pressure: 40 % of full-load steam flow (A)
export const BYPASS_RATED_FLOW = 760
// Opening per bar of pressure above the setpoint
const GAIN = 0.145
// Seconds of the integral action
const INTEGRAL_TIME = 180
// Seconds the valve takes for its full travel
const TRAVEL_TIME = 5

// kg/s through the valve at this opening, 0 to 1, and steam pressure in bar
export const bypassFlow = (opening: number, pressure: number) =>
  opening * BYPASS_RATED_FLOW * (pressure / BYPASS_SETPOINT)

export type Bypass = {
  // bar
  readonly setpoint: () => number
  // 0 shut to 1 fully open
  readonly opening: () => number
  // Moves the valve for one step at this steam pressure in bar
  readonly step: (pressure: number, dt: number) => void
}

const within = (part: number) => Math.min(Math.max(part, 0), 1)

// Starts balanced at its setpoint: the integral holds the opening
export function createBypass(start: number): Bypass {
  const setpoint = BYPASS_SETPOINT
  let opening = within(start)
  let integral = opening

  return {
    setpoint: () => setpoint,
    opening: () => opening,
    step: (pressure, dt) => {
      const error = pressure - setpoint
      const asked = GAIN * error + integral
      // No winding up while the valve is at an end and the error pushes further past it
      const pushing = (asked <= 0 && error < 0) || (asked >= 1 && error > 0)
      if (!pushing) integral = within(integral + (GAIN * error * dt) / INTEGRAL_TIME)
      const travel = dt / TRAVEL_TIME
      opening += Math.min(Math.max(within(asked) - opening, -travel), travel)
    },
  }
}

/**
 * How far a knob is turned, -1 fully to LOWER to 1 fully to RAISE, and what that does to its value. The value changes
 * by the square of the turn, so that a small turn is fine and a full turn is quick. A key press also gives one step at
 * once, counted from what the board reads so that it always shows, and the held key adds to it only after a short time,
 * so that a tap gives that one step.
 */

// The turn of a key just pressed (A)
const KEY_TURN = 0.25
// Seconds a key is held before the knob turns further, and the seconds it then takes to the end (A)
const KEY_WAIT = 1
const KEY_SWEEP = 2
// Seconds a key is down before its travel counts, on top of the step of the press (A)
const KEY_TAP = 0.2
// Pixels of a drag that leave the knob at HOLD, and that turn it fully (A)
const DEAD_ZONE = 4
const FULL_DRAG = 80

export function dragTurn(pixels: number): number {
  const past = Math.max(Math.abs(pixels) - DEAD_ZONE, 0) / (FULL_DRAG - DEAD_ZONE)
  return Math.sign(pixels) * Math.min(past, 1)
}

export function keyTurn(seconds: number): number {
  const further = Math.min(Math.max(seconds - KEY_WAIT, 0) / KEY_SWEEP, 1)
  return KEY_TURN + (1 - KEY_TURN) * further
}

// The square of the turn summed over the seconds a key has been held, exact so that the ticks do not matter
export function keyTravel(seconds: number): number {
  const waiting = KEY_TURN ** 2 * Math.min(seconds, KEY_WAIT)
  const sweeping = (keyTurn(seconds) ** 3 - KEY_TURN ** 3) / ((3 * (1 - KEY_TURN)) / KEY_SWEEP)
  return waiting + sweeping + Math.max(seconds - KEY_WAIT - KEY_SWEEP, 0)
}

// The travel that a held key adds to the step of its press
export function heldTravel(seconds: number): number {
  return keyTravel(Math.max(seconds, KEY_TAP)) - keyTravel(KEY_TAP)
}

type Range = { readonly min: number; readonly max: number; readonly step: number }

// The whole step the turn has come to, or null when it has not yet passed the value last sent
export function nextValue(
  exact: number,
  sent: number,
  travel: number,
  { min, max, step }: Range,
): number | null {
  const direction = Math.sign(travel)
  const steps = direction > 0 ? Math.floor(exact / step + 1e-6) : Math.ceil(exact / step - 1e-6)
  // Rounding must not put it outside the range
  const value = Math.min(Math.max(Number((steps * step).toFixed(6)), min), max)
  return (value - sent) * direction > 1e-9 ? value : null
}

// One step on from what the board reads, so that every press shows, or null at the end of the range
export function pressedValue(value: number, direction: number, range: Range): number | null {
  // The board reads the value rounded to the decimals of the step
  const read = Number(value.toFixed(Math.round(-Math.log10(range.step))))
  return nextValue(read + direction * range.step, value, direction, range)
}

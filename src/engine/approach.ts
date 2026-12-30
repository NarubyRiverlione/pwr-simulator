/**
 * A value on its way to a target in a straight line, for what runs up and down at a fixed rate.
 */

// Answers the value after a move of at most `most` towards the target, which it never passes
export function approach(value: number, target: number, most: number): number {
  return value < target ? Math.min(target, value + most) : Math.max(target, value - most)
}

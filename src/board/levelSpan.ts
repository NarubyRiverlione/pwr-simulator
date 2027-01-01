/**
 * Where a level stands in the drawing of its vessel.
 */

// The heights of 0 and 100 %
export type LevelSpan = { empty: number; full: number }

// The height of a part of the span, from 0 to 1; what is past an end stays at that end
export const heightIn = ({ empty, full }: LevelSpan, part: number) =>
  empty - (empty - full) * Math.min(1, Math.max(0, part))

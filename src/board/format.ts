/**
 * How the board writes values.
 */

// Plant time as hours, minutes and seconds
export function formatPlantTime(seconds: number): string {
  // The small addition keeps a whole second from showing as the one before
  const whole = Math.floor(seconds + 1e-6)
  return [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":")
}

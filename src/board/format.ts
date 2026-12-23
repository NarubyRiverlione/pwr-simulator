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

// Small values in powers of ten, as power runs over many decades
export function formatPower(percent: number): string {
  if (percent === 0) return "0 %"
  const size = Math.abs(percent)
  // From 99.5 two significant digits would give 1.0e+2
  const digits =
    size < 0.001 ? percent.toExponential(1) : size >= 99.5 ? percent.toFixed(0) : percent.toPrecision(2)
  return `${digits} %`
}

export function formatCountRate(perSecond: number): string {
  return `${Math.abs(perSecond) < 10_000 ? perSecond.toFixed(0) : perSecond.toExponential(1)} counts/s`
}

export function formatReactivity(pcm: number): string {
  // Adding zero turns a rounded -0 into 0
  const whole = Math.round(pcm) + 0
  return `${whole > 0 ? "+" : ""}${whole} pcm`
}

export function formatPeriod(seconds: number | null): string {
  return seconds === null ? "∞" : `${seconds.toFixed(0)} s`
}

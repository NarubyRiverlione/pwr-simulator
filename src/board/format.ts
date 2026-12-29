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

// Fixed decimals, without the minus sign of a value that rounds to zero
export function formatFixed(value: number, decimals: number): string {
  const text = value.toFixed(decimals)
  return Number(text) === 0 ? text.replace("-", "") : text
}

// Two significant digits, whole numbers from 99.5, where two digits would give 1.0e+2
function twoDigits(percent: number): string {
  return Math.abs(percent) >= 99.5 ? percent.toFixed(0) : percent.toPrecision(2)
}

// Small values in powers of ten, as power runs over many decades
export function formatPower(percent: number): string {
  if (percent === 0) return "0 %"
  return `${Math.abs(percent) < 0.001 ? percent.toExponential(1) : twoDigits(percent)} %`
}

// The power below which the intermediate range reads as nothing, under the source range block point (A)
const NO_INTERMEDIATE_RANGE = 0.00001 // % (A)

// Never in powers of ten
export function formatIntermediateRange(percent: number): string {
  return `${percent < NO_INTERMEDIATE_RANGE ? "0" : twoDigits(percent)} %`
}

// One decimal: low power is read on the intermediate range
export function formatReactorPower(percent: number): string {
  return `${formatFixed(percent, 1)} %`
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
  return seconds === null ? "∞" : `${formatFixed(seconds, 0)} s`
}

export function formatBoron(ppm: number): string {
  return `${ppm.toFixed(2)} ppm`
}

// Percent withdrawn of rods: never shows 100 % for rods that are not fully out
export const formatWithdrawn = (percent: number) => (percent < 100 ? Math.min(99, Math.round(percent)) : 100)

// Rounded down, so that the full amount shows only when it has gone in
export function formatLitres(litres: number): string {
  return `${Math.floor(litres)} L`
}

/**
 * The reactivity of the core in pcm (ADR 0004, 0005): the excess that follows from the boron concentration (ADR 0010),
 * the worth of the inserted rods and the moderator and Doppler feedback. Zero is hot, zero power, all rods out, without the excess.
 * Sources: docs/research/reference-plant.md, docs/research/rod-banks.md.
 */
import type { Bank, PlantState } from "../presets.ts"
import { CLUSTERS, CONTROL_BANKS, SHUTDOWN_BANKS } from "../rods/banks.ts"

// The excess at the reference boron concentration (A)
const EXCESS = 1800

export const REFERENCE_BORON_PPM = 825

// pcm a ppm of boron holds down (ADR 0010)
const BORON_WORTH = 12

const excess = (boron: number) => EXCESS - BORON_WORTH * (boron - REFERENCE_BORON_PPM)

// The boron concentration at which these conditions are critical
export const criticalBoron = (conditions: Conditions) =>
  conditions.boron + reactivity(conditions) / BORON_WORTH

const HOT_CELSIUS = 292

const CONTROL_WORTH = { A: 548, B: 1171, C: 1203, D: 788 }

// All shutdown banks together
const SHUTDOWN_WORTH = 2332

const clustersOf = (bank: Bank) => CLUSTERS[bank].reduce((sum, clusters) => sum + clusters, 0)

const SHUTDOWN_CLUSTERS = SHUTDOWN_BANKS.reduce((sum, bank) => sum + clustersOf(bank), 0)

// A group's worth follows its share of clusters (A)
const groupWorths = (bank: Bank, bankWorth: number) =>
  CLUSTERS[bank].map((clusters) => (bankWorth * clusters) / clustersOf(bank))

const WORTHS = [
  ...CONTROL_BANKS.map((bank) => ({ bank, groups: groupWorths(bank, CONTROL_WORTH[bank]) })),
  ...SHUTDOWN_BANKS.map((bank) => ({
    bank,
    groups: groupWorths(bank, (SHUTDOWN_WORTH * clustersOf(bank)) / SHUTDOWN_CLUSTERS),
  })),
]

// The S-curve: the worth held by rods this fraction inserted
const inserted = (fraction: number) => fraction - Math.sin(2 * Math.PI * fraction) / (2 * Math.PI)

// The last rods asked about: they stand still in most steps, and a moved set is a new object
let last: { readonly rods: PlantState["rods"]; readonly worth: number } | undefined

export function rodWorth(rods: PlantState["rods"]): number {
  if (last?.rods === rods) return last.worth
  let total = 0
  for (const { bank, groups } of WORTHS)
    for (const [group, worth] of groups.entries())
      total += worth * inserted(1 - (rods[bank][group] as number) / 100)
  last = { rods, worth: total }
  return total
}

// Moderator coefficient at 825 ppm: °C and pcm/K
const COEFFICIENTS: readonly (readonly [number, number])[] = [
  [50, 1.4],
  [149, 2.9],
  [232, -3.2],
  [292, -17],
]

// The integral of the coefficient from 50 °C: straight between the points, flat below, last slope above
function moderatorFrom50(celsius: number): number {
  let [from, value] = COEFFICIENTS[0] as readonly [number, number]
  if (celsius <= from) return value * (celsius - from)
  let total = 0
  let slope = 0
  for (const [to, next] of COEFFICIENTS.slice(1)) {
    slope = (next - value) / (to - from)
    if (celsius <= to) break
    total += ((value + next) / 2) * (to - from)
    ;[from, value] = [to, next]
  }
  const span = celsius - from
  return total + (value + (slope * span) / 2) * span
}

export const moderator = (coolantCelsius: number) =>
  moderatorFrom50(coolantCelsius) - moderatorFrom50(HOT_CELSIUS)

// pcm per square root of kelvin
const DOPPLER = -124

const rootKelvin = (celsius: number) => Math.sqrt(celsius + 273.15)

export const doppler = (fuelCelsius: number) => DOPPLER * (rootKelvin(fuelCelsius) - rootKelvin(HOT_CELSIUS))

export type Conditions = Pick<PlantState, "rods" | "coolantAverage" | "fuel" | "boron">

export function reactivity({ rods, coolantAverage, fuel, boron }: Conditions): number {
  return excess(boron) - rodWorth(rods) + moderator(coolantAverage) + doppler(fuel)
}

/**
 * The reactivity of the core in pcm (ADR 0004, 0005): the excess that follows from the boron concentration (ADR 0010),
 * the worth of the inserted rods, the moderator feedback that follows the concentration, the Doppler feedback and the xenon (ADR 0018). Zero is hot, zero
 * power, all rods out, without the excess and without xenon.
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
// Away from 292 °C a ppm is worth more or less than that, so each try corrects what the last one left over
export function criticalBoron(conditions: Conditions): number {
  let boron = conditions.boron
  for (let i = 0; i < CORRECTIONS; i++) boron += reactivity({ ...conditions, boron }) / BORON_WORTH
  return boron
}

// Each leaves less than half of the error before it, so this is far more than needed
const CORRECTIONS = 40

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

const ALL_RODS_WORTH = WORTHS.flatMap(({ groups }) => groups).reduce((sum, worth) => sum + worth, 0)

// The S-curve: the worth held by rods this fraction inserted
const inserted = (fraction: number) => fraction - Math.sin(2 * Math.PI * fraction) / (2 * Math.PI)

export function rodWorth(rods: PlantState["rods"]): number {
  let total = 0
  for (const { bank, groups } of WORTHS)
    for (const [group, worth] of groups.entries())
      total += worth * inserted(1 - (rods[bank][group] as number) / 100)
  return total
}

type Curve = readonly (readonly [number, number])[]

// Moderator coefficient at 825 ppm: °C and pcm/K
const COEFFICIENTS: Curve = [
  [50, 1.4],
  [149, 2.9],
  [232, -3.2],
  [292, -17],
]

// The integral of a coefficient from its first point: straight between the points, flat below, last slope above
function integral(curve: Curve, celsius: number): number {
  let [from, value] = curve[0] as readonly [number, number]
  if (celsius <= from) return value * (celsius - from)
  let total = 0
  let slope = 0
  for (let i = 1; i < curve.length; i++) {
    const [to, next] = curve[i] as readonly [number, number]
    slope = (next - value) / (to - from)
    if (celsius <= to) break
    total += ((value + next) / 2) * (to - from)
    from = to
    value = next
  }
  const span = celsius - from
  return total + (value + (slope * span) / 2) * span
}

// °C of the rows and ppm of the columns below (docs/research/boron.md, section 4)
const CELSIUS = [22, 50, 100, 150, 200, 250, 270, 280, 292, 300, 315]
const COLUMN_PPM = [0, 500, 1000, 1500, 2000]
// pcm/K
const COLUMNS = [
  [-1.7, -3.2, -5.9, -10, -16.9, -26.8, -34.7, -39.7, -46.9, -52.7, -63],
  [-0.9, 0.5, 1.1, -0.4, -4.4, -12.1, -17, -20.2, -25.2, -29.7, -37],
  [-0.3, 1.6, 3.9, 4.4, 2.6, -3, -7, -9.5, -13.3, -16.3, -21],
  [1.3, 3.9, 6.8, 7.8, 7, 4.3, 2.4, 1.2, -0.5, -1.9, -4],
  [2.5, 6.5, 10.5, 13, 14.4, 14.5, 14, 13.6, 12.9, 12.3, 11],
]

const CURVES: readonly Curve[] = COLUMNS.map((column) =>
  column.map((value, row) => [CELSIUS[row] as number, value] as const),
)

const HOT_INTEGRALS = CURVES.map((curve) => integral(curve, HOT_CELSIUS))

// pcm from 292 °C by the curves at this concentration: straight between them, the outer one beyond
function tabulated(celsius: number, ppm: number): number {
  const held = Math.min(Math.max(ppm, 0), COLUMN_PPM[COLUMN_PPM.length - 1] as number)
  const above = Math.max(
    1,
    COLUMN_PPM.findIndex((column) => column >= held),
  )
  const at = (i: number) => integral(CURVES[i] as Curve, celsius) - (HOT_INTEGRALS[i] as number)
  const low = COLUMN_PPM[above - 1] as number
  const share = (held - low) / ((COLUMN_PPM[above] as number) - low)
  return at(above - 1) * (1 - share) + at(above) * share
}

// The curve at 825 ppm, moved by what the tabulated curves say a change in concentration does to it
export function moderator(coolantCelsius: number, boron = REFERENCE_BORON_PPM): number {
  const reference = integral(COEFFICIENTS, coolantCelsius) - integral(COEFFICIENTS, HOT_CELSIUS)
  if (boron === REFERENCE_BORON_PPM) return reference
  return reference + tabulated(coolantCelsius, boron) - tabulated(coolantCelsius, REFERENCE_BORON_PPM)
}

// pcm per square root of kelvin
const DOPPLER = -124

const rootKelvin = (celsius: number) => Math.sqrt(celsius + 273.15)

export const doppler = (fuelCelsius: number) => DOPPLER * (rootKelvin(fuelCelsius) - rootKelvin(HOT_CELSIUS))

export type Conditions = Pick<PlantState, "rods" | "coolantAverage" | "fuel" | "boron" | "xenon">

// A caller that keeps the worth of its rods can hand it in
export function reactivity(
  { rods, coolantAverage, fuel, boron, xenon }: Conditions,
  worth = rodWorth(rods),
): number {
  return excess(boron) - worth + moderator(coolantAverage, boron) + doppler(fuel) - xenon
}

// °C of a cold core, that of the cold shutdown preset
const COLD_CELSIUS = 50

// pcm the cold core is subcritical with all rods in and without xenon (ADR 0018)
export const coldShutdownMargin = (boron: number) =>
  ALL_RODS_WORTH - excess(boron) - moderator(COLD_CELSIUS, boron) - doppler(COLD_CELSIUS)

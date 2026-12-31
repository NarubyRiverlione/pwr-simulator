/**
 * The gauges of the reactor panel, on two plates: the neutron readings, and the coolant. A value with a setpoint
 * has a scale with its bands. The source range is off while its scram is blocked, as
 * that takes the high voltage off its detectors.
 */
import type { ReactNode } from "react"
import type { Gauge, Snapshot } from "../engine/index.ts"
import {
  formatCountRate,
  formatIntermediateRange,
  formatPeriod,
  formatReactivity,
  formatReactorPower,
  formatTemperature,
} from "./format.ts"
import { Reading } from "./Reading.tsx"
import { ReferenceCard } from "./ReferenceCard.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { Scale } from "./Scale.tsx"

type Limits = Pick<Snapshot, "limits">

type NeutronProps = Limits & Pick<Snapshot, "power" | "countRate" | "reactivity" | "period" | "blockedScrams">

type CoolantProps = Limits & Pick<Snapshot, "coolantAverage" | "referenceTemperature" | "pressure">

// The last one says that the instrument is off
type Row = readonly [string, string, Gauge?, number?, boolean?]

// The rows in `first` lead and those in `together` follow the others; each of the two wraps as one
type PlateProps = Limits & {
  label: string
  title: string
  rows: readonly Row[]
  first?: readonly Row[]
  together?: readonly Row[]
  corner?: ReactNode
}

function GaugePlate({ label, title, first, rows, together, corner, limits }: PlateProps) {
  const reading = ([name, text, gauge, value, off]: Row) => {
    return (
      <Reading key={name} name={name} value={text}>
        {gauge && <Scale gauge={gauge} value={value ?? null} limits={limits} off={off} />}
      </Reading>
    )
  }
  return (
    <section aria-label={label} className="plate">
      <h2>{title}</h2>
      {corner}
      <div className="readings">
        {first && <div className="together temperatures">{first.map(reading)}</div>}
        {rows.map(reading)}
        {together && <div className="together">{together.map(reading)}</div>}
      </div>
    </section>
  )
}

export function NeutronReadings({
  power,
  countRate,
  reactivity,
  period,
  blockedScrams,
  limits,
  openCard,
  showCard,
}: NeutronProps & CardState) {
  const sourceOff = blockedScrams.includes("source-range")
  const rows: readonly Row[] = [
    ["Reactor power", formatReactorPower(power), "power", power],
    ["Source range", sourceOff ? "OFF" : formatCountRate(countRate), "countRate", countRate, sourceOff],
    ["Intermediate range", formatIntermediateRange(power), "intermediateRange", power],
  ]
  const together: readonly Row[] = [
    ["Reactivity ρ", formatReactivity(reactivity)],
    ["Reactor period", formatPeriod(period), "period", period ?? undefined],
  ]
  return (
    <GaugePlate
      label="Neutron readings"
      title="Neutrons"
      rows={rows}
      together={together}
      corner={<ReferenceCard card="startup-rate" openCard={openCard} showCard={showCard} />}
      limits={limits}
    />
  )
}

export function CoolantReadings({ coolantAverage, referenceTemperature, pressure, limits }: CoolantProps) {
  const temperatures: readonly Row[] = [
    ["Coolant average", formatTemperature(coolantAverage), "coolantAverage", coolantAverage],
    ["Reference temperature", formatTemperature(referenceTemperature)],
  ]
  const rows: readonly Row[] = [["Primary pressure", `${pressure.toFixed(1)} bar`, "pressure", pressure]]
  return (
    <GaugePlate label="Coolant readings" title="Coolant" first={temperatures} rows={rows} limits={limits} />
  )
}

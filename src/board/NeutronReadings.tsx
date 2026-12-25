/**
 * The gauges of the reactor panel, on two plates: the neutron readings, and the coolant. A value with a setpoint
 * has a scale with its bands. The source range is off while its scram is blocked, as
 * that takes the high voltage off its detectors.
 */
import type { Gauge, Snapshot } from "../engine/index.ts"
import { formatCountRate, formatPeriod, formatReactivity, formatReactorPower } from "./format.ts"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

type Limits = Pick<Snapshot, "limits">

type NeutronProps = Limits & Pick<Snapshot, "power" | "countRate" | "reactivity" | "period" | "blockedScrams">

type CoolantProps = Limits & Pick<Snapshot, "coolantAverage" | "pressure">

// The last one says that the instrument is off
type Row = readonly [string, string, Gauge?, number?, boolean?]

type PlateProps = Limits & { label: string; title: string; rows: readonly Row[] }

function GaugePlate({ label, title, rows, limits }: PlateProps) {
  return (
    <section aria-label={label} className="plate">
      <h2>{title}</h2>
      <div className="readings">
        {rows.map(([name, text, gauge, value = null, off]) => (
          <Reading key={name} name={name} value={text}>
            {gauge && <Scale gauge={gauge} value={value} limits={limits} off={off} />}
          </Reading>
        ))}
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
}: NeutronProps) {
  const sourceOff = blockedScrams.includes("source-range")
  const rows: readonly Row[] = [
    ["Reactor power", formatReactorPower(power), "power", power],
    ["Source range", sourceOff ? "OFF" : formatCountRate(countRate), "countRate", countRate, sourceOff],
    ["Intermediate range", formatReactorPower(power), "intermediateRange", power],
    ["Reactivity ρ", formatReactivity(reactivity)],
    ["Reactor period", formatPeriod(period), "period", period ?? undefined],
  ]
  return <GaugePlate label="Neutron readings" title="Neutrons" rows={rows} limits={limits} />
}

export function CoolantReadings({ coolantAverage, pressure, limits }: CoolantProps) {
  const rows: readonly Row[] = [
    ["Coolant average", `${coolantAverage.toFixed(1)} °C`, "coolantAverage", coolantAverage],
    ["Primary pressure", `${pressure.toFixed(1)} bar`, "pressure", pressure],
  ]
  return <GaugePlate label="Coolant readings" title="Coolant" rows={rows} limits={limits} />
}

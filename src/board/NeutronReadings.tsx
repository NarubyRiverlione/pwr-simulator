/**
 * The wall gauges of the reactor panel, on two plates: the neutron readings, and the coolant. A value with a setpoint
 * has a scale with its bands. The source range is off while its scram is blocked, as
 * that takes the high voltage off its detectors.
 */
import type { Gauge, Snapshot } from "../engine/index.ts"
import { formatCountRate, formatPeriod, formatReactivity, formatReactorPower } from "./format.ts"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

type Props = Pick<
  Snapshot,
  | "power"
  | "countRate"
  | "reactivity"
  | "period"
  | "coolantAverage"
  | "marginToBoiling"
  | "pressure"
  | "flow"
  | "limits"
  | "blockedScrams"
>

// The last one says that the instrument is off
type Row = readonly [string, string, Gauge?, number?, boolean?]

export function NeutronReadings(snapshot: Props) {
  const { power, countRate, reactivity, period, coolantAverage, marginToBoiling, pressure } = snapshot
  const sourceOff = snapshot.blockedScrams.includes("source-range")
  const neutrons: readonly Row[] = [
    ["Reactor power", formatReactorPower(power), "power", power],
    ["Source range", sourceOff ? "OFF" : formatCountRate(countRate), "countRate", countRate, sourceOff],
    ["Intermediate range", formatReactorPower(power), "intermediateRange", power],
    ["Reactivity ρ", formatReactivity(reactivity)],
    ["Reactor period", formatPeriod(period), "period", period ?? undefined],
  ]
  const coolant: readonly Row[] = [
    ["Coolant average", `${coolantAverage.toFixed(1)} °C`, "coolantAverage", coolantAverage],
    ["Margin to boiling", `${marginToBoiling.toFixed(1)} K`, "marginToBoiling", marginToBoiling],
    ["Primary pressure", `${pressure.toFixed(1)} bar`, "pressure", pressure],
  ]
  const plate = (label: string, title: string, rows: readonly Row[]) => (
    <section aria-label={label} className="plate">
      <h2>{title}</h2>
      <div className="readings">
        {rows.map(([name, text, gauge, value = null, off]) => (
          <Reading key={name} name={name} value={text}>
            {gauge && <Scale gauge={gauge} value={value} limits={snapshot.limits} off={off} />}
          </Reading>
        ))}
      </div>
    </section>
  )
  return (
    <>
      {plate("Neutron readings", "Neutrons", neutrons)}
      {plate("Coolant readings", "Coolant", coolant)}
    </>
  )
}

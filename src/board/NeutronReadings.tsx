/**
 * The wall gauges of the reactor panel, on two plates: the neutron readings, and the coolant. A value with a setpoint
 * has a scale with its bands.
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
>

type Row = readonly [string, string, Gauge?, number?]

export function NeutronReadings(snapshot: Props) {
  const { power, countRate, reactivity, period, coolantAverage, marginToBoiling, pressure } = snapshot
  const neutrons: readonly Row[] = [
    ["Reactor power", formatReactorPower(power), "power", power],
    ["Source range", formatCountRate(countRate), "countRate", countRate],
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
        {rows.map(([name, text, gauge, value = null]) => (
          <Reading key={name} name={name} value={text}>
            {gauge && <Scale gauge={gauge} value={value} limits={snapshot.limits} />}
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

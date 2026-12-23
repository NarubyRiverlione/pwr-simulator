/**
 * The wall gauges of the reactor panel, on two plates: the neutron readings with decay heat, and the coolant. A value
 * with a setpoint has a scale with its bands.
 */
import type { Gauge, Snapshot } from "../engine/index.ts"
import { formatCountRate, formatPeriod, formatPower, formatReactivity } from "./format.ts"
import { Scale } from "./Scale.tsx"

type Props = Pick<
  Snapshot,
  | "power"
  | "countRate"
  | "reactivity"
  | "period"
  | "decayHeat"
  | "coolantAverage"
  | "marginToBoiling"
  | "pressure"
  | "flow"
  | "limits"
>

type Row = readonly [string, string, Gauge?]

export function NeutronReadings(snapshot: Props) {
  const { power, countRate, reactivity, period, coolantAverage, marginToBoiling, pressure, decayHeat } =
    snapshot
  const neutrons: readonly Row[] = [
    ["Reactor power", formatPower(power), "power"],
    ["Source range", formatCountRate(countRate), "countRate"],
    ["Reactivity", formatReactivity(reactivity)],
    ["Reactor period", formatPeriod(period)],
    ["Decay heat", formatPower(decayHeat)],
  ]
  const coolant: readonly Row[] = [
    ["Coolant average", `${coolantAverage.toFixed(1)} °C`, "coolantAverage"],
    ["Margin to boiling", `${marginToBoiling.toFixed(1)} K`, "marginToBoiling"],
    ["Primary pressure", `${pressure.toFixed(1)} bar`, "pressure"],
  ]
  const plate = (label: string, title: string, rows: readonly Row[]) => (
    <section aria-label={label} className="plate">
      <h2>{title}</h2>
      <div className="readings">
        {rows.map(([name, value, gauge]) => (
          <div key={name}>
            <div>{name}</div>
            <output aria-label={name} className="lcd">
              {value}
            </output>
            {gauge && <Scale gauge={gauge} value={snapshot[gauge]} limits={snapshot.limits} />}
          </div>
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

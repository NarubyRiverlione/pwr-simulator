/**
 * The wall gauges of the reactor panel: power, source range count rate, reactivity, reactor period, coolant
 * temperature, margin to boiling, primary pressure and decay heat. A value with a setpoint has a scale with its bands.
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

export function NeutronReadings(snapshot: Props) {
  const { power, countRate, reactivity, period, coolantAverage, marginToBoiling, pressure, decayHeat } =
    snapshot
  const readings: readonly (readonly [string, string, Gauge?])[] = [
    ["Reactor power", formatPower(power), "power"],
    ["Source range", formatCountRate(countRate), "countRate"],
    ["Reactivity", formatReactivity(reactivity)],
    ["Reactor period", formatPeriod(period)],
    ["Decay heat", formatPower(decayHeat)],
    ["Coolant average", `${coolantAverage.toFixed(1)} °C`, "coolantAverage"],
    ["Margin to boiling", `${marginToBoiling.toFixed(1)} K`, "marginToBoiling"],
    ["Primary pressure", `${pressure.toFixed(1)} bar`, "pressure"],
  ]
  return (
    <section aria-label="Wall gauges" className="readings">
      {readings.map(([name, value, gauge]) => (
        <div key={name}>
          <div>{name}</div>
          <output aria-label={name} className="lcd">
            {value}
          </output>
          {gauge && <Scale gauge={gauge} value={snapshot[gauge]} limits={snapshot.limits} />}
        </div>
      ))}
    </section>
  )
}

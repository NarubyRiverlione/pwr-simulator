/**
 * The neutron readings on the reactor panel: power, source range count rate, reactivity and reactor period.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatCountRate, formatPeriod, formatPower, formatReactivity } from "./format.ts"

type Props = Pick<Snapshot, "power" | "countRate" | "reactivity" | "period">

export function NeutronReadings({ power, countRate, reactivity, period }: Props) {
  const readings = [
    ["Reactor power", formatPower(power)],
    ["Source range", formatCountRate(countRate)],
    ["Reactivity", formatReactivity(reactivity)],
    ["Reactor period", formatPeriod(period)],
  ] as const
  return (
    <section aria-label="Neutron readings" className="plate">
      <h2>Neutrons</h2>
      <div className="readings">
        {readings.map(([name, value]) => (
          <div key={name}>
            <div>{name}</div>
            <output aria-label={name} className="lcd">
              {value}
            </output>
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * PROTOTYPE. A lane with one or two readings over plant time: the limits as lines, now at four fifths, and after it a
 * dashed line for where the reading goes at its present rate. Hovering reads the values at that time.
 */
import type { Snapshot } from "../../src/engine/index.ts"
import { rateOf, redLimits } from "./history.ts"
import type { Key, Sample } from "./history.ts"

export const NAMES: Readonly<Record<Key, readonly [string, string, number]>> = {
  power: ["Reactor power", "%", 1],
  load: ["Turbine load", "%", 1],
  level: ["Steam generator level", "%", 1],
  average: ["Coolant average", "°C", 1],
  steam: ["Steam flow", "kg/s", 0],
  feed: ["Feedwater flow", "kg/s", 0],
  steamPressure: ["Steam pressure", "bar", 1],
  primaryPressure: ["Primary pressure", "bar", 1],
  vacuum: ["Condenser pressure", "mbar", 0],
  deaerator: ["Deaerator level", "%", 1],
  bypass: ["Bypass opening", "%", 0],
  valve: ["Feedwater valve", "%", 1],
  startUp: ["Start-up flow", "kg/s", 1],
  speed: ["Turbine speed", "rpm", 0],
  output: ["Output", "MW", 0],
}

// Fixed ends, so that a small wobble does not fill the lane; the others follow the reading
const ENDS: Partial<Record<Key, readonly [number, number]>> = {
  power: [0, 120],
  load: [0, 120],
  level: [0, 80],
  steam: [0, 2200],
  feed: [0, 2200],
  bypass: [0, 100],
  valve: [0, 100],
  deaerator: [0, 100],
  output: [0, 1300],
  startUp: [0, 120],
}

// Part of the lane before now
export const PAST = 0.8
// Points drawn at most
const POINTS = 240

function endsOf(keys: readonly Key[], shown: readonly Sample[]): readonly [number, number] {
  const fixed = keys[0] && ENDS[keys[0]]
  if (fixed) return fixed
  const values = shown.flatMap((sample) => keys.map((key) => sample[key]))
  const low = Math.min(...values)
  const high = Math.max(...values)
  const room = Math.max((high - low) * 0.15, 5)
  return [low - room, high + room]
}

type Props = {
  keys: readonly Key[]
  snapshot: Snapshot
  samples: readonly Sample[]
  // Seconds of plant time across the lane
  span: number
  // The time under the pointer, or null
  at: number | null
}

export function Trend({ keys, snapshot, samples, span, at }: Props) {
  const now = snapshot.plantTime
  const start = now - span * PAST
  const inView = samples.filter(({ t }) => t >= start)
  const stride = Math.ceil(inView.length / POINTS)
  const shown = inView.filter((_, index) => index % stride === 0 || index === inView.length - 1)
  const [low, high] = endsOf(keys, shown.length > 0 ? shown : samples.slice(-1))
  const x = (t: number) => ((t - start) / span) * 1000
  const y = (value: number) => 100 - Math.min(Math.max((value - low) / (high - low), 0), 1) * 100
  const limits = [
    ...new Map(redLimits(snapshot).map((limit) => [`${limit.key}${limit.at}`, limit])).values(),
  ].filter(({ key, at: value }) => keys.includes(key) && value > low && value < high)
  const read = at === null ? samples.at(-1) : (samples.findLast(({ t }) => t <= at) ?? samples[0])
  return (
    <div className="lane">
      <div className="lane-names">
        {keys.map((key, index) => {
          const [name, unit, decimals] = NAMES[key]
          return (
            <div key={key}>
              <i className={`key s${index}`} />
              <span>{name}</span>
              <b>
                {read ? read[key].toFixed(decimals) : "–"} <small>{unit}</small>
              </b>
            </div>
          )
        })}
      </div>
      <svg
        viewBox="0 0 1000 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Trend of ${keys.map((key) => NAMES[key][0]).join(" and ")}`}
      >
        <rect className="ahead" x={PAST * 1000} y="0" width={(1 - PAST) * 1000} height="100" />
        {limits.map((limit) => (
          <line
            key={`${limit.key}${limit.at}`}
            className="limit"
            x1="0"
            x2="1000"
            y1={y(limit.at)}
            y2={y(limit.at)}
          />
        ))}
        {keys.map((key, index) => {
          const last = samples.at(-1)
          if (!last) return null
          const ahead = span * (1 - PAST)
          return (
            <g key={key} className={`s${index}`}>
              <polyline points={shown.map((sample) => `${x(sample.t)},${y(sample[key])}`).join(" ")} />
              <line
                className="guess"
                x1={x(last.t)}
                y1={y(last[key])}
                x2="1000"
                y2={y(last[key] + rateOf(samples, key) * ahead)}
              />
            </g>
          )
        })}
        <line className="now" x1={PAST * 1000} x2={PAST * 1000} y1="0" y2="100" />
        {at !== null && <line className="cross" x1={x(at)} x2={x(at)} y1="0" y2="100" />}
      </svg>
    </div>
  )
}

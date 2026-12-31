/**
 * The scale of a gauge: green, with a yellow band past each alarm setpoint and a red one past each scram setpoint,
 * and a needle at the value. A blue zone runs from the point where a startup scram can be blocked, under the yellow band
 * of its warning and the red one. The setpoints and block points come with the snapshot, so the board holds none. A period that is infinite,
 * negative or zero is not a short one, as to the protections, and sits at the long end. The scale of an
 * instrument that is off is grey, with no needle and no bands, and keeps its place. A scale can also be red from the most
 * the equipment can take, and have a mark under it for where the value belongs.
 */
import type {
  BypassHeatZone,
  CondensateZone,
  CondenserPressureZone,
  ExhaustMoistureZone,
  Gauge,
  Limit,
  SteamGeneratorZone,
  SteamPressureZone,
  TurbineOilZone,
} from "../engine/index.ts"
import { TANK_VOLUME } from "../engine/index.ts"

// Gauges of the secondary side and the turbine, which no scram watches
type SteamGauge =
  | "bypassHeat"
  | "steamPressure"
  | "bypassOpening"
  | "steamReliefOpening"
  | "condenserPressure"
  | "hotwellLevel"
  | "storageTank"
  | "deaeratorLevel"
  | "lubeOilPressure"
  | "jackingOilPressure"
  | "glandSteamPressure"
  | "turbineLoad"
  | "electricalOutput"
  | "exhaustMoisture"
  | "temperatureDifference"

// The yellow zones of the difference from the reference temperature; the board makes them from the band of the engine
export type TemperatureDifferenceZone = {
  readonly gauge: "temperatureDifference"
  readonly level: "alarm"
  readonly side: "below" | "above"
  // K
  readonly at: number
}

// The ends of each scale; the source range runs over decades
const SCALES: Readonly<Record<Gauge | SteamGauge, { min: number; max: number; log?: boolean }>> = {
  // Percent of full power, past the limit at full load, where the turbine takes all the heat and the bypass 40 % more (A)
  bypassHeat: { min: 0, max: 150 }, // (A)
  // Past the highest steam safety valve (A)
  steamPressure: { min: 0, max: 100 },
  bypassOpening: { min: 0, max: 100 },
  steamReliefOpening: { min: 0, max: 100 },
  // mbar, over decades up to about the atmosphere
  condenserPressure: { min: 10, max: 1000, log: true },
  // Percent, m³ and percent
  hotwellLevel: { min: 0, max: 100 },
  storageTank: { min: 0, max: TANK_VOLUME },
  deaeratorLevel: { min: 0, max: 100 },
  // bar (A)
  lubeOilPressure: { min: 0, max: 2 }, // (A)
  jackingOilPressure: { min: 0, max: 150 }, // (A)
  // mbar above the atmosphere (A)
  glandSteamPressure: { min: 0, max: 200 }, // (A)
  // Percent of the steam flow at full load, past the highest setpoint, and MWe past what that gives (A)
  turbineLoad: { min: 0, max: 110 }, // (A)
  electricalOutput: { min: 0, max: 1500 }, // (A)
  // Percent of water, past the 15 % at full load without the reheater (A)
  exhaustMoisture: { min: 0, max: 20 }, // (A)
  // K off the reference temperature, past the 15.4 K at which the bypass trips open (ADR 0023)
  temperatureDifference: { min: -6, max: 18 }, // (A)
  power: { min: 0, max: 120 },
  // Reactor power over decades, down to the shutdown level (A). The LCD reads it in amps, which are linear in power,
  // so the logarithmic scale has the same places in amps
  intermediateRange: { min: 1e-6, max: 120, log: true },
  countRate: { min: 1, max: 1e6, log: true },
  coolantAverage: { min: 0, max: 360 },
  pressure: { min: 0, max: 200 },
  flow: { min: 0, max: 100 },
  // K (A)
  deltaT: { min: 0, max: 50 },
  marginToBoiling: { min: 0, max: 200 },
  // Percent of the narrow range
  steamGeneratorLevel: { min: 0, max: 100 },
  period: { min: 5, max: 1000, log: true },
}

// Later ones are drawn over earlier ones
const DRAWN: readonly Limit["level"][] = ["block", "alarm", "scram"]

// Only the period can be null, which is infinite
type Props = {
  gauge: Gauge | SteamGauge
  value: number | null
  limits: readonly (
    | Limit
    | SteamPressureZone
    | BypassHeatZone
    | CondenserPressureZone
    | CondensateZone
    | SteamGeneratorZone
    | TurbineOilZone
    | ExhaustMoistureZone
    | TemperatureDifferenceZone
  )[]
  off?: boolean
  // What the equipment can take at most, which is no setpoint: red from there up
  limit?: number
  // Where the value belongs now, such as a programmed level
  mark?: number
}

// A period that is infinite, negative or zero sits at the long end
function needleAt(gauge: Gauge | SteamGauge, value: number | null, max: number) {
  if (value === null || (gauge === "period" && value <= 0)) return max
  return value
}

export function Scale({ gauge, value, limits, off, limit: most, mark }: Props) {
  const name = `${gauge} scale`
  if (off) return <span className="scale off" role="img" aria-label={name} style={{ display: "block" }} />
  const { min, max, log } = SCALES[gauge]
  const along = log ? Math.log10 : (x: number) => x
  // Percent along the scale, kept on it
  const at = (x: number) =>
    Math.min(Math.max(((along(Math.max(x, min)) - along(min)) / (along(max) - along(min))) * 100, 0), 100)
  const needle = needleAt(gauge, value, max)
  // Scram bands are drawn last, over the others
  const bands = limits
    .filter((limit) => limit.gauge === gauge)
    .sort((a, b) => DRAWN.indexOf(a.level) - DRAWN.indexOf(b.level))
  return (
    <span className="scale" role="img" aria-label={name} style={{ display: "block" }}>
      {bands.map((limit, index) => {
        const [from, to] = limit.side === "below" ? [0, at(limit.at)] : [at(limit.at), 100]
        return (
          <span
            key={index}
            className={`band-${limit.level}`}
            data-level={limit.level}
            data-side={limit.side}
            data-at={limit.at}
            style={{ left: `${from}%`, width: `${to - from}%` }}
          />
        )
      })}
      {most !== undefined && (
        <span
          className="band-scram"
          data-at={most}
          style={{ left: `${at(most)}%`, width: `${100 - at(most)}%` }}
        />
      )}
      {mark !== undefined && <span className="mark" data-at={mark} style={{ left: `${at(mark)}%` }} />}
      <span className="needle" style={{ left: `${at(needle)}%` }} />
    </span>
  )
}

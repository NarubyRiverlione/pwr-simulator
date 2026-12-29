/**
 * The chart of the 1/M plot: the points, and the line through the last two down to zero. The axes take in every point.
 */
import { AXIS_UNITS, ALL_BANK_STEPS, inverseM } from "./plot.ts"
import type { Axis, PlotPoint } from "./plot.ts"

const WIDTH = 400
const HEIGHT = 210
const LEFT = 52
const RIGHT = 388
const TOP = 10
const BOTTOM = 172

// Boron axis: rounded to this many ppm, and how far past the points it follows a prediction
const PPM_GRID = 100
const PPM_REACH = 200

const X_TICKS = 4
const Y_STEP = 0.25

type Props = { axis: Axis; points: readonly PlotPoint[]; prediction: number | null }

// The rods have a fixed length; boron takes the points, and a prediction close to them
function rangeOf({ axis, points, prediction }: Props): readonly [number, number] {
  if (axis === "rods") return [0, ALL_BANK_STEPS]
  const taken = points.map((point) => point.x)
  if (taken.length === 0) return [0, 2000]
  const least = Math.min(...taken)
  const most = Math.max(...taken)
  const near = prediction !== null && prediction >= least - PPM_REACH && prediction <= most + PPM_REACH
  const all = near ? [...taken, prediction] : taken
  const low = Math.max(Math.floor((Math.min(...all) - 1) / PPM_GRID) * PPM_GRID, 0)
  return [low, Math.ceil((Math.max(...all) + 1) / PPM_GRID) * PPM_GRID]
}

export function PlotChart(props: Props) {
  const { axis, points, prediction } = props
  const [low, high] = rangeOf(props)
  const values = points.map((point) => inverseM(points, point))
  // 1 at the least, and higher for a count rate that fell
  const top = Math.ceil(Math.max(1, ...values) / Y_STEP) * Y_STEP
  const x = (value: number) => LEFT + ((value - low) / (high - low)) * (RIGHT - LEFT)
  const y = (value: number) => BOTTOM - (value / top) * (BOTTOM - TOP)
  // A grid line every quarter, wider apart on a tall axis
  const spacing = Math.ceil(top / (4 * Y_STEP)) * Y_STEP
  const yTicks = Array.from({ length: Math.floor(top / spacing) + 1 }, (_, tick) => tick * spacing)
  const xTicks = Array.from({ length: X_TICKS + 1 }, (_, tick) => low + (tick * (high - low)) / X_TICKS)

  // From the point before the last to zero, cut off at the edge of the chart
  const from = points[points.length - 2]
  let line = null
  if (from !== undefined && prediction !== null) {
    const start = inverseM(points, from)
    const end = Math.min(Math.max(prediction, low), high)
    const endValue = (start * (prediction - end)) / (prediction - from.x)
    line = <line className="prediction" x1={x(from.x)} y1={y(start)} x2={x(end)} y2={y(endValue)} />
  }

  return (
    <svg className="plot-chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="1/M chart">
      {yTicks.map((tick) => (
        <g key={tick}>
          <line className="grid" x1={LEFT} x2={RIGHT} y1={y(tick)} y2={y(tick)} />
          <text x={LEFT - 5} y={y(tick) + 4} textAnchor="end">
            {tick}
          </text>
        </g>
      ))}
      {xTicks.map((tick) => (
        <g key={tick}>
          <line className="grid" x1={x(tick)} x2={x(tick)} y1={TOP} y2={BOTTOM} />
          <text x={x(tick)} y={BOTTOM + 15} textAnchor="middle">
            {Math.round(tick)}
          </text>
        </g>
      ))}
      <text x={(LEFT + RIGHT) / 2} y={HEIGHT - 4} textAnchor="middle">
        {axis === "rods" ? "Control bank steps (A to D)" : "Boron concentration (ppm)"}
      </text>
      <text
        x={11}
        y={(TOP + BOTTOM) / 2}
        textAnchor="middle"
        transform={`rotate(-90 11 ${(TOP + BOTTOM) / 2})`}
      >
        1/M
      </text>
      {line}
      {points.map((point, index) => {
        const value = values[index] as number
        return (
          <circle key={index} className="point" cx={x(point.x)} cy={y(value)} r={4}>
            <title>{`${Math.round(point.x)} ${AXIS_UNITS[axis]}, 1/M ${value.toFixed(3)}`}</title>
          </circle>
        )
      })}
    </svg>
  )
}

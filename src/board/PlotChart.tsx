/**
 * The chart of the 1/M plot: the points, and the line through the last two down to zero. The axes take in every point. It is drawn
 * to the size it gets, so that its text keeps its size.
 */
import { AXIS_UNITS, ALL_BANK_STEPS, inverseM } from "./plot.ts"
import type { Axis, PlotPoint } from "./plot.ts"
import { useSize } from "./useSize.ts"

// Room around the grid for the ticks and the axis names
const LEFT = 52
const RIGHT_MARGIN = 14
const TOP = 10
const BOTTOM_MARGIN = 38

// Narrower than this per tick, and the numbers on the axis run into each other
const TICK_ROOM = 60

// Boron axis: rounded to this many ppm, and how far past the points it follows a prediction
const PPM_GRID = 100
const PPM_REACH = 200

const MAX_X_TICKS = 4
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
  const [box, { width, height }] = useSize()
  const right = width - RIGHT_MARGIN
  const bottom = height - BOTTOM_MARGIN
  const ticks = Math.max(Math.min(Math.floor((right - LEFT) / TICK_ROOM), MAX_X_TICKS), 1)
  const [low, high] = rangeOf(props)
  const values = points.map((point) => inverseM(points, point))
  // 1 at the least, and higher for a count rate that fell
  const top = Math.ceil(Math.max(1, ...values) / Y_STEP) * Y_STEP
  const x = (value: number) => LEFT + ((value - low) / (high - low)) * (right - LEFT)
  const y = (value: number) => bottom - (value / top) * (bottom - TOP)
  // A grid line every quarter, wider apart on a tall axis
  const spacing = Math.ceil(top / (4 * Y_STEP)) * Y_STEP
  const yTicks = Array.from({ length: Math.floor(top / spacing) + 1 }, (_, tick) => tick * spacing)
  const xTicks = Array.from({ length: ticks + 1 }, (_, tick) => low + (tick * (high - low)) / ticks)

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
    <div ref={box} className="plot-graph">
      <svg className="plot-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="1/M chart">
        {yTicks.map((tick) => (
          <g key={tick}>
            <line className="grid" x1={LEFT} x2={right} y1={y(tick)} y2={y(tick)} />
            <text x={LEFT - 5} y={y(tick) + 4} textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <g key={tick}>
            <line className="grid" x1={x(tick)} x2={x(tick)} y1={TOP} y2={bottom} />
            <text x={x(tick)} y={bottom + 15} textAnchor="middle">
              {Math.round(tick)}
            </text>
          </g>
        ))}
        <text x={(LEFT + right) / 2} y={height - 4} textAnchor="middle">
          {axis === "rods" ? "Control bank steps (A to D)" : "Boron concentration (ppm)"}
        </text>
        <text
          x={11}
          y={(TOP + bottom) / 2}
          textAnchor="middle"
          transform={`rotate(-90 11 ${(TOP + bottom) / 2})`}
        >
          1/M
        </text>
        {line}
        {points.map((point, index) => {
          const value = values[index] as number
          return (
            <circle
              key={index}
              className={index === points.length - 1 ? "point last" : "point"}
              cx={x(point.x)}
              cy={y(value)}
              r={index === points.length - 1 ? 6 : 4}
            >
              <title>{`${Math.round(point.x)} ${AXIS_UNITS[axis]}, 1/M ${value.toFixed(3)}`}</title>
            </circle>
          )
        })}
      </svg>
    </div>
  )
}

/**
 * The coolant average against the turbine load: the programme as a line, the band without a warning around it, the load
 * setpoint, the temperature below which rod withdrawal is blocked and a dot where the plant is, yellow while the warning
 * stands. Every figure comes from the snapshot. A coolant off the diagram holds the dot at its edge.
 */
import type { Snapshot } from "../engine/index.ts"

// K shown below the block on rod withdrawal and above the reference at full load (A)
const UNDER = 4
const OVER = 6
// Degrees between the marks of the temperature
const EVERY = 10
const LOADS = [0, 20, 40, 60, 80, 100]
const LEFT = 52
const RIGHT = 612
const TOP = 14
const BOTTOM = 262

export function CoolantProgrammeDiagram({ snapshot }: { snapshot: Snapshot }) {
  const { coolantProgramme, turbineLoad, loadSetpoint, coolantAverage, referenceTemperature, alarms } =
    snapshot
  const { atNoLoad, atFullLoad, band, withdrawalBlock } = coolantProgramme
  const low = withdrawalBlock - UNDER
  const high = atFullLoad + OVER
  const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most)
  const x = (load: number) => LEFT + (clamp(load, 0, 100) / 100) * (RIGHT - LEFT)
  const y = (temperature: number) =>
    BOTTOM - ((clamp(temperature, low, high) - low) / (high - low)) * (BOTTOM - TOP)
  const line = (off: number) => [`${x(0)},${y(atNoLoad + off)}`, `${x(100)},${y(atFullLoad + off)}`]
  const [below, above] = [line(-band), line(band)]
  const warned = alarms.some(({ id, state }) => id === "off-programme" && state !== "cleared")
  const first = Math.ceil(low / EVERY) * EVERY
  const marks = Array.from({ length: Math.floor((high - first) / EVERY) + 1 }, (_, i) => first + i * EVERY)
  return (
    <svg
      className="programme"
      viewBox="0 0 640 306"
      role="img"
      aria-label="Coolant average against turbine load"
    >
      <rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} fill="#1d2a12" />
      <polygon
        data-testid="programme-band"
        points={[...above, ...below.reverse()].join(" ")}
        fill="#46603a"
      />
      <polyline data-testid="programme-line" points={line(0).join(" ")} stroke="#c9e29a" strokeWidth="2" />
      <line
        x1={LEFT}
        x2={RIGHT}
        y1={y(withdrawalBlock)}
        y2={y(withdrawalBlock)}
        stroke="#ffd23f"
        strokeDasharray="6 4"
      />
      <text x={x(99)} y={y(withdrawalBlock) + 14} textAnchor="end" fontSize="12" fill="#ffd23f">
        rod withdrawal blocked below {withdrawalBlock} °C
      </text>
      <line
        data-testid="programme-setpoint"
        x1={x(loadSetpoint)}
        x2={x(loadSetpoint)}
        y1={TOP}
        y2={BOTTOM}
        stroke="#7fb2e5"
        strokeDasharray="2 4"
      />
      {/* On the left of its line near the right edge, where the text would run off the diagram */}
      <text
        x={x(loadSetpoint) + (loadSetpoint > 80 ? -5 : 5)}
        y={TOP + 14}
        textAnchor={loadSetpoint > 80 ? "end" : "start"}
        fontSize="12"
        fill="#7fb2e5"
      >
        setpoint {loadSetpoint} %
      </text>
      <g fontSize="12">
        {marks.map((at) => (
          <text key={at} x={LEFT - 6} y={y(at) + 4} textAnchor="end">
            {at}
          </text>
        ))}
        {LOADS.map((at) => (
          <text key={at} x={x(at)} y={BOTTOM + 15} textAnchor="middle">
            {at}
          </text>
        ))}
      </g>
      <g fontSize="13" fontWeight="bold" textAnchor="middle">
        <text x={x(50)} y={BOTTOM + 32}>
          Turbine load, %
        </text>
        <text transform={`translate(13 ${(TOP + BOTTOM) / 2}) rotate(-90)`}>Coolant average, °C</text>
      </g>
      <line
        x1={x(turbineLoad)}
        x2={x(turbineLoad)}
        y1={y(referenceTemperature)}
        y2={y(coolantAverage)}
        stroke="#fff"
      />
      <circle
        data-testid="programme-dot"
        cx={x(turbineLoad)}
        cy={y(coolantAverage)}
        r="7"
        fill={warned ? "#ffd23f" : "#fff"}
        stroke="#111"
        strokeWidth="1.5"
      />
    </svg>
  )
}

/**
 * The 1/M plot on the reactor page, in place of the core display: the readouts, the chart and the buttons side by side.
 * The operator takes its points by hand, and reads where the line through the last two says the core will be critical.
 * New plot asks for the axis first. In a narrow window the buttons stand below the readouts, and the note on the source
 * range, which does not fit there, below the chart.
 */
import { useState } from "react"
import type { Snapshot } from "../engine/index.ts"
import { formatWithdrawn } from "./format.ts"
import { bankPercents, controlSteps, positionOf, predictCritical, AXIS_UNITS } from "./plot.ts"
import type { Axis } from "./plot.ts"
import { PlotChart } from "./PlotChart.tsx"
import { Reading } from "./Reading.tsx"
import type { PlotState } from "./usePlot.ts"
import { useWideScreen } from "./useWideScreen.ts"

const AXES: readonly (readonly [Axis, string])[] = [
  ["rods", "Against rod steps"],
  ["boron", "Against boron"],
]

type Props = Pick<Snapshot, "rods" | "boron" | "countRate" | "blockedScrams"> & { plot: PlotState }

export function PlotView({ plot, rods, boron, countRate, blockedScrams }: Props) {
  const [choosing, setChoosing] = useState(false)
  const { axis, points } = plot
  const sourceOff = blockedScrams.includes("source-range")
  const prediction = predictCritical(axis, points)
  const wide = useWideScreen()
  const note = sourceOff && (
    <p className="plot-note">No point: the source range is off, as its scram is blocked.</p>
  )

  const start = (next: Axis) => {
    setChoosing(false)
    plot.restart(next)
  }

  return (
    <section aria-label="1/M plot" className="plot">
      <div className="readings">
        <Reading
          name="Predicted critical"
          value={prediction === null ? "—" : `${Math.round(prediction)} ${AXIS_UNITS[axis]}`}
        />
        <Reading name="Control banks" value={`${Math.round(controlSteps(rods))} steps`}>
          <table className="bank-percents" aria-label="Control bank positions">
            <tbody>
              {bankPercents(rods).map(([bank, percent]) => (
                <tr key={bank}>
                  <th scope="row">{bank}</th>
                  <td>{`${formatWithdrawn(percent)} %`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reading>
      </div>
      <PlotChart axis={axis} points={points} prediction={prediction} />
      <div className="plot-controls">
        <button
          type="button"
          disabled={sourceOff}
          onClick={() => plot.take({ x: positionOf(axis, { rods, boron }), count: countRate })}
        >
          Take point
        </button>
        <button type="button" disabled={points.length === 0} onClick={plot.removeLast}>
          Remove last
        </button>
        <button type="button" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
          New plot
        </button>
        {choosing &&
          AXES.map(([value, label]) => (
            <button key={value} type="button" className="plot-axis" onClick={() => start(value)}>
              {label}
            </button>
          ))}
        {wide && note}
      </div>
      {!wide && note}
    </section>
  )
}

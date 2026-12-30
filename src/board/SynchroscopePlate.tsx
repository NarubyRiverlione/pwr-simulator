/**
 * The synchroscope with the turbine speed and the slip. The needle turns clockwise while the turbine is fast; the band at
 * 12 o'clock is where the check relay closes. With the breaker closed it stands there, dimmed.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed, formatTurbineSpeed } from "./format.ts"
import { Reading } from "./Reading.tsx"

const HOURS = Array.from({ length: 12 }, (_, hour) => hour)

function Dial({ phase, closed }: { phase: number; closed: boolean }) {
  return (
    <svg
      className="synchroscope"
      viewBox="-60 -60 120 120"
      width="150"
      height="150"
      role="img"
      aria-label="Synchroscope"
    >
      <circle r="57" fill="#f4f1e6" stroke="#55585a" strokeWidth="5" />
      <path d="M -8.6 -49 A 50 50 0 0 1 8.6 -49 L 6.6 -38 A 39 39 0 0 0 -6.6 -38 Z" fill="#6fae5a" />
      {HOURS.map((hour) => (
        <line
          key={hour}
          y1="-50"
          y2={hour % 3 === 0 ? -41 : -45}
          stroke="#111"
          strokeWidth={hour % 3 === 0 ? 2.5 : 1.2}
          transform={`rotate(${hour * 30})`}
        />
      ))}
      <g fill="#111" textAnchor="middle" fontSize="9" fontWeight="bold">
        <text x="-19" y="25">
          SLOW
        </text>
        <text x="19" y="25">
          FAST
        </text>
      </g>
      <g data-testid="synchroscope-needle" transform={`rotate(${phase * 360})`} opacity={closed ? 0.35 : 1}>
        <path d="M -2.5 12 L 0 -44 L 2.5 12 Z" fill="#b3261e" />
      </g>
      <circle r="5" fill="#333" />
    </svg>
  )
}

export function SynchroscopePlate({ snapshot }: { snapshot: Snapshot }) {
  const { synchroscopePhase, breakerClosed, rotorSpeed, slip } = snapshot
  const slipText = formatFixed(slip, 1)
  return (
    <section aria-label="Synchroscope" className="plate synchroscope-plate">
      <h2>Synchroscope</h2>
      <div className="synchroscope-row">
        <Dial phase={synchroscopePhase} closed={breakerClosed} />
        <div className="readings stacked">
          <Reading name="Turbine speed" value={formatTurbineSpeed(rotorSpeed)} />
          <Reading name="Slip" value={`${Number(slipText) > 0 ? "+" : ""}${slipText} rpm`} />
        </div>
      </div>
    </section>
  )
}

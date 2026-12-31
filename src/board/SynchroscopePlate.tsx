/**
 * The synchroscope with the turbine speed and the slip. One LED of the ring is lit, and the light runs clockwise
 * while the turbine is fast. The green one at 12 o'clock is where the check relay closes; on the grid it stays lit.
 */
import type { Snapshot } from "../engine/index.ts"
import { formatFixed, formatTurbineSpeed } from "./format.ts"
import { Reading } from "./Reading.tsx"

// One every 15 degrees, clockwise from 12 o'clock
const LEDS = 24

function Dial({ phase }: { phase: number }) {
  const lit = Math.round(phase * LEDS) % LEDS
  return (
    <svg
      className="synchroscope"
      viewBox="-60 -60 120 120"
      width="150"
      height="150"
      role="img"
      aria-label="Synchroscope"
    >
      <circle r="57" fill="#1a1a1a" stroke="#55585a" strokeWidth="5" />
      {Array.from({ length: LEDS }, (_, led) => (
        <circle
          key={led}
          className={`led ${led === 0 ? "green" : "red"}${led === lit ? " lit" : ""}`}
          cy="-46"
          r={led === 0 ? 5 : 4}
          transform={`rotate(${led * (360 / LEDS)})`}
        />
      ))}
      <g fill="#ddd" textAnchor="middle" fontSize="9" fontWeight="bold">
        <text x="-17" y="12">
          SLOW
        </text>
        <text x="17" y="12">
          FAST
        </text>
      </g>
      <g fill="none" stroke="#ddd" strokeWidth="2">
        <path d="M -6 -18 A 19 19 0 0 0 -19 -5 M -23 -9 L -19 -4 L -14 -8" />
        <path d="M 6 -18 A 19 19 0 0 1 19 -5 M 23 -9 L 19 -4 L 14 -8" />
      </g>
    </svg>
  )
}

export function SynchroscopePlate({ snapshot }: { snapshot: Snapshot }) {
  const { synchroscopePhase, rotorSpeed, slip } = snapshot
  const slipText = formatFixed(slip, 1)
  return (
    <section aria-label="Synchroscope" className="plate synchroscope-plate">
      <h2>Synchroscope</h2>
      <div className="synchroscope-row">
        <Dial phase={synchroscopePhase} />
        <div className="readings stacked">
          <Reading name="Turbine speed" value={formatTurbineSpeed(rotorSpeed)} />
          <Reading name="Slip" value={`${Number(slipText) > 0 ? "+" : ""}${slipText} rpm`} />
        </div>
      </div>
    </section>
  )
}

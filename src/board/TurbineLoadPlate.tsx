/**
 * The turbine load: the setpoint and the load, which is the steam that really flows, the knob of the setpoint, the rate
 * and HOLD LOAD.
 */
import { LOAD_RATES, LOAD_SETPOINT_RANGE } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"
import { formatFixed } from "./format.ts"
import { Knob } from "./Knob.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

// Change per second of the setpoint with the knob turned fully, in percent (A)
const SETPOINT_RATE = 10

type Props = { snapshot: Snapshot; send: (command: Command) => void }

export function TurbineLoadPlate({ snapshot, send }: Props) {
  const { turbineLoad, loadSetpoint, loadRate } = snapshot
  const setpoint = `${loadSetpoint} %`
  return (
    <section aria-label="Turbine load" className="plate turbine-load">
      <h2>Turbine load</h2>
      <div className="turbine-load-controls">
        <div className="readings">
          <Reading name="Load setpoint" value={setpoint} />
          <Reading name="Turbine load" value={`${formatFixed(turbineLoad, 1)} %`}>
            <Scale gauge="turbineLoad" value={turbineLoad} limits={[]} mark={loadSetpoint} />
          </Reading>
        </div>
        <Knob
          label="Turbine load setpoint knob"
          value={loadSetpoint}
          text={setpoint}
          min={LOAD_SETPOINT_RANGE[0]}
          max={LOAD_SETPOINT_RANGE[1]}
          step={1}
          rate={SETPOINT_RATE}
          onChange={(percent) => send({ type: "setLoadSetpoint", percent, held: true })}
          onRelease={() => send({ type: "releaseLoadKnob" })}
        />
        <div role="group" aria-label="Load rate" className="controls">
          <span>%/min</span>
          {LOAD_RATES.map((rate) => (
            <button
              key={rate}
              type="button"
              aria-pressed={loadRate === rate}
              onClick={() => send({ type: "setLoadRate", rate })}
            >
              {rate}
            </button>
          ))}
          <button type="button" onClick={() => send({ type: "holdLoad" })}>
            HOLD LOAD
          </button>
        </div>
      </div>
    </section>
  )
}

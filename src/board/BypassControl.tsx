/**
 * The bypass valve: the switch for automatic and manual, its opening, what is set, and one knob. The knob works on the
 * pressure setpoint in automatic and on the opening in manual, as only that one moves the valve (ADR 0013). Automatic
 * works on PRESSURE or TEMPERATURE, each the head of a column with its readings, which all stay in view whatever is
 * selected (ADR 0023). The override of the low temperature shut-off has its button here, and a lamp says when the valve
 * is shut off or limited, and why.
 */
import { BYPASS_SETPOINT_RANGE } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"
import { DifferenceReading } from "./DifferenceReading.tsx"
import { formatTemperature } from "./format.ts"
import { Knob } from "./Knob.tsx"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"
import { MODES, OPENING_RATE, SIGNALS } from "./valveControls.ts"

// Change per second of the setpoint with the knob turned fully, in bar (A)
const SETPOINT_RATE = 8

const SHUT_OFF = {
  "cooling water": "Shut off, condenser not cooled",
  vacuum: "Shut off, no vacuum",
  coolant: "Shut off, coolant cold",
}

export function BypassControl({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  const { bypassMode, bypassOpening, bypassSetpoint, bypassDemand, limits } = snapshot
  const { bypassOverride, bypassMaxOpening, condenserShutOffCause } = snapshot
  // The condenser is named when both shut-offs apply, as the operator can act on it
  const shutOff = SHUT_OFF[condenserShutOffCause ?? "coolant"]
  const setpoint = `${bypassSetpoint.toFixed(1)} bar`
  const demand = bypassDemand === null ? "—" : `${bypassDemand.toFixed(0)} %`
  const release = () => send({ type: "releaseBypassKnob" })
  const [pressure, temperature] = SIGNALS.map(([signal, label]) => (
    <button
      type="button"
      aria-pressed={snapshot.bypassSignal === signal}
      onClick={() => send({ type: "setBypassSignal", signal })}
    >
      {label}
    </button>
  ))
  return (
    <section aria-label="Bypass valve" className="plate">
      <h2>Bypass valve</h2>
      <div className="controls">
        {MODES.map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={bypassMode === mode}
            onClick={() => send({ type: "setBypassMode", mode })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="controls">
        <button
          type="button"
          aria-pressed={bypassOverride}
          onClick={() => send({ type: "switchBypassOverride", on: !bypassOverride })}
        >
          Low temperature override
        </button>
        <Lamp
          name="Bypass shut-off lamp"
          lit={bypassMaxOpening < 100}
          state={[bypassMaxOpening === 0 ? shutOff : `Limited to ${bypassMaxOpening} %`, "Not shut off"]}
        />
      </div>
      <div className="readings openings">
        <Reading name="Bypass opening" value={`${bypassOpening.toFixed(0)} %`}>
          <Scale gauge="bypassOpening" value={bypassOpening} limits={limits} />
        </Reading>
        <Reading name="Opening by hand" value={demand} />
      </div>
      <div className="signals">
        <div>
          {pressure}
          <div className="readings">
            <Reading name="Pressure setpoint" value={setpoint} />
          </div>
          {bypassDemand === null ? (
            <Knob
              key="setpoint"
              label="Pressure setpoint knob"
              value={bypassSetpoint}
              text={setpoint}
              min={BYPASS_SETPOINT_RANGE[0]}
              max={BYPASS_SETPOINT_RANGE[1]}
              step={0.1}
              rate={SETPOINT_RATE}
              onChange={(bar) => send({ type: "setBypassSetpoint", bar, held: true })}
              onRelease={release}
            />
          ) : (
            <Knob
              key="opening"
              label="Opening knob"
              value={bypassDemand}
              text={demand}
              min={0}
              // Shut off it turns as ever, so that the refusal shows; limited it stops at the limit
              max={bypassMaxOpening || 100}
              step={1}
              rate={OPENING_RATE}
              onChange={(percent) => send({ type: "setBypassOpening", percent, held: true })}
              onRelease={release}
            />
          )}
        </div>
        <div>
          {temperature}
          <div className="readings stacked">
            <Reading name="Reference temperature" value={formatTemperature(snapshot.referenceTemperature)} />
            <DifferenceReading snapshot={snapshot} />
          </div>
        </div>
      </div>
    </section>
  )
}

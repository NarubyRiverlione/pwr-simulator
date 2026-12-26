/**
 * The bypass valve: the switch for automatic and manual, its opening, what is set, and one knob. The knob works on the
 * pressure setpoint in automatic and on the opening in manual, as only that one moves the valve (ADR 0013). The override
 * of the low temperature shut-off has its button here, and a lamp says when the valve is shut off or limited, and why.
 */
import { BYPASS_SETPOINT_RANGE } from "../engine/index.ts"
import type { BypassMode, Command, Snapshot } from "../engine/index.ts"
import { Knob } from "./Knob.tsx"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

const MODES: readonly (readonly [BypassMode, string])[] = [
  ["automatic", "Automatic"],
  ["manual", "Manual"],
]

// Change per second with the knob turned fully, in bar and in percent open (A)
const SETPOINT_RATE = 8
const OPENING_RATE = 16

export function BypassControl({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  const { bypassMode, bypassOpening, bypassSetpoint, bypassDemand, limits } = snapshot
  const { bypassOverride, bypassMaxOpening, condenserShutOff } = snapshot
  // The condenser is named when both shut-offs apply, as the operator can act on it
  const shutOff = condenserShutOff ? "Shut off, condenser not cooled" : "Shut off, coolant cold"
  const setpoint = `${bypassSetpoint.toFixed(1)} bar`
  const demand = bypassDemand === null ? "—" : `${bypassDemand.toFixed(0)} %`
  const release = () => send({ type: "releaseBypassKnob" })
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
      <div className="readings">
        <Reading name="Bypass opening" value={`${bypassOpening.toFixed(0)} %`}>
          <Scale gauge="bypassOpening" value={bypassOpening} limits={limits} />
        </Reading>
      </div>
      <div className="readings">
        <Reading name="Pressure setpoint" value={setpoint} />
        <Reading name="Opening by hand" value={demand} />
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
    </section>
  )
}

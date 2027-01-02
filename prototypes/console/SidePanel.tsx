/**
 * PROTOTYPE. The controls of the selected component: its state, readings and trend, buttons for a choice, and a field
 * for a target. What stops the plant or a part of it asks for a second click.
 */
import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import type { Snapshot } from "../../src/engine/index.ts"
import type { Sample } from "./history.ts"
import type { Action, Choice, Component, Target } from "./model.ts"
import { Trend } from "./Trend.tsx"

export type Do = (say: string, command: Action["command"]) => void

// ms the second click is waited for
const CONFIRM_MS = 4000

function ActionButton({ action, run }: { action: Action; run: Do }) {
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    if (!asked) return
    const timer = setTimeout(() => setAsked(false), CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [asked])
  const click = () => {
    if (action.confirm && !action.now && !asked) {
      setAsked(true)
      return
    }
    setAsked(false)
    run(action.say, action.command)
  }
  return (
    <button type="button" aria-pressed={action.now} className={asked ? "asked" : ""} onClick={click}>
      {asked
        ? `Confirm ${action.label.toLowerCase()}`
        : action.now
          ? (action.is ?? action.label)
          : action.label}
    </button>
  )
}

const ChoiceControl = ({ control, run }: { control: Choice; run: Do }) => (
  <div role="group" aria-label={control.name} className="control">
    <h4>{control.name}</h4>
    <div className="segments">
      {control.actions.map((action) => (
        <ActionButton key={action.label} action={action} run={run} />
      ))}
    </div>
  </div>
)

function TargetControl({ control, run }: { control: Target; run: Do }) {
  const { name, unit, value, min, max, step, blocked } = control
  const [typed, setTyped] = useState("")
  const wanted = Number(typed.replace(",", "."))
  const filled = typed.trim() !== ""
  const wrong = filled && !(wanted >= min && wanted <= max)
  const set = (next: number) => {
    const inside = Math.min(Math.max(Math.round(next * 10) / 10, min), max)
    run(`${control.say} ${inside}`, control.command(inside))
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!filled || wrong) return
    set(wanted)
    setTyped("")
  }
  return (
    <form aria-label={name} className="control" onSubmit={submit}>
      <h4>
        {name}
        <b>
          {value.toFixed(1)} <small>{unit}</small>
        </b>
      </h4>
      {blocked ? (
        <div className="blocked">
          <span>{blocked.why}</span>
          <button type="button" onClick={() => run(blocked.action.say, blocked.action.command)}>
            Take manual
          </button>
        </div>
      ) : (
        <div className="target">
          <button type="button" aria-label={`${name} down ${step}`} onClick={() => set(value - step)}>
            −{step}
          </button>
          <input
            inputMode="decimal"
            aria-label={`${name} target in ${unit}`}
            aria-invalid={wrong}
            placeholder={`${min} to ${max}`}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <button type="button" aria-label={`${name} up ${step}`} onClick={() => set(value + step)}>
            +{step}
          </button>
          <button type="submit" className="go" disabled={!filled || wrong}>
            Set
          </button>
        </div>
      )}
    </form>
  )
}

type Props = { component: Component; snapshot: Snapshot; samples: readonly Sample[]; span: number; run: Do }

export function SidePanel({ component, snapshot, samples, span, run }: Props) {
  return (
    <section aria-label="Selected component" className="side">
      <header>
        <h2>{component.name}</h2>
        <span className={`chip ${component.tone}`}>{component.state}</span>
      </header>
      <dl>
        {component.rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {component.controls.map((control) =>
        control.kind === "choice" ? (
          <ChoiceControl key={control.name} control={control} run={run} />
        ) : (
          <TargetControl key={control.name} control={control} run={run} />
        ),
      )}
      {component.controls.length === 0 && <p className="none">Readings only in this prototype.</p>}
      <div className="own-trend">
        <Trend keys={component.trend} snapshot={snapshot} samples={samples} span={span} at={null} />
      </div>
    </section>
  )
}

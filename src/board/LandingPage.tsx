/**
 * The landing page (ADR 0018): the preset and the history that a session starts with, and "Start". The choice is plain
 * data held outside, so it can be set from elsewhere and stays when the page is left. "Back" is there with a session.
 * Its controls are the simulator's and not the plant's.
 */
import { chosenHistory, HISTORY_KINDS, hoursRange, POWER_RANGE } from "../drawStart.ts"
import type { SessionChoice } from "../drawStart.ts"
import { PRESET_NAMES, takesHistory } from "../engine/index.ts"
import { OFFERED_PRESETS } from "./offeredPresets.ts"
import "./board.css"

const HISTORY_NAMES: Readonly<Record<SessionChoice["history"], string>> = {
  surprise: "Surprise me",
  choose: "Choose",
  none: "No xenon",
}

type ChoiceProps = { choice: SessionChoice; onChoice: (choice: SessionChoice) => void }

type RangeProps = {
  label: string
  unit: string
  range: readonly [number, number]
  value: number
  onChange: (value: number) => void
}

// A list of the whole numbers of a range, so that nothing outside it can be chosen
function RangeSelect({ label, unit, range: [low, high], value, onChange }: RangeProps) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {Array.from({ length: high - low + 1 }, (_, index) => low + index).map((option) => (
          <option key={option} value={option}>
            {option} {unit}
          </option>
        ))}
      </select>
    </label>
  )
}

function History({ choice, onChoice }: ChoiceProps) {
  const { power, hours } = chosenHistory(choice)
  return (
    <fieldset>
      <legend>Power history</legend>
      <div className="controls">
        {HISTORY_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className="game"
            aria-pressed={choice.history === kind}
            onClick={() => onChoice({ ...choice, history: kind })}
          >
            {HISTORY_NAMES[kind]}
          </button>
        ))}
      </div>
      {choice.history === "choose" && (
        <div className="controls">
          <RangeSelect
            label="Power before scram"
            unit="%"
            range={POWER_RANGE}
            value={power}
            onChange={(next) => onChoice({ ...choice, power: next })}
          />
          <RangeSelect
            label="Hours since scram"
            unit="h"
            range={hoursRange(choice.preset)}
            value={hours}
            onChange={(next) => onChoice({ ...choice, hours: next })}
          />
        </div>
      )}
    </fieldset>
  )
}

type Props = ChoiceProps & { onStart: () => void; onBack?: () => void }

export function LandingPage({ choice, onChoice, onStart, onBack }: Props) {
  return (
    <main className="landing">
      <div className="plate">
        <h1>PWR Simulator</h1>
        <small title="Version and commit of this build">{__BUILD__}</small>
        <fieldset>
          <legend>Preset</legend>
          <div className="controls">
            {OFFERED_PRESETS.map((id) => (
              <button
                key={id}
                type="button"
                className="game"
                aria-pressed={choice.preset === id}
                onClick={() => onChoice({ ...choice, preset: id })}
              >
                {PRESET_NAMES[id]}
              </button>
            ))}
          </div>
        </fieldset>
        {takesHistory(choice.preset) && <History choice={choice} onChoice={onChoice} />}
        <div className="controls">
          {onBack && (
            <button type="button" className="game" onClick={onBack}>
              Back
            </button>
          )}
          <button type="button" className="game start" onClick={onStart}>
            Start
          </button>
        </div>
      </div>
    </main>
  )
}

/**
 * The landing page (ADR 0018): a header with the way to the privacy notice (#205), the plant diagram (#123) with "Plant guide" in its empty corner, and one plate
 * with the exercises (#150), the preset and the history that a session starts with, and "Start". The choice is plain
 * data held outside, so it stays when the page is left. A component of the diagram opens the guide at its text.
 * "Back to session" is there with a session. Nothing moves or changes size with a choice: what does not apply keeps
 * its room, hidden.
 * Its controls are the simulator's and not the plant's.
 */
import { chosenHistory, HISTORY_KINDS, hoursRange, POWER_RANGE } from "../drawStart.ts"
import type { SessionChoice } from "../drawStart.ts"
import { EXERCISES } from "../exercises.ts"
import { PRESET_NAMES, takesHistory } from "../engine/index.ts"
import { OFFERED_PRESETS } from "./offeredPresets.ts"
import { CoveredButton } from "./CoveredButton.tsx"
import { PlantDiagram } from "./PlantDiagram.tsx"
import "./board.css"

const HISTORY_NAMES: Readonly<Record<SessionChoice["history"], string>> = {
  surprise: "Surprise me",
  choose: "Choose",
  none: "No xenon",
}

type ChoiceProps = { choice: SessionChoice; onChoice: (choice: SessionChoice) => void }

// Keeps its room, out of reach of the pointer, the tab key and a screen reader
const shownWhen = (shown: boolean) => (shown ? undefined : ({ visibility: "hidden" } as const))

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

function Preset({ choice, onChoice }: ChoiceProps) {
  return (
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
  )
}

function History({ choice, onChoice }: ChoiceProps) {
  const { power, hours } = chosenHistory(choice)
  return (
    <fieldset style={shownWhen(takesHistory(choice.preset))}>
      <legend>Power history</legend>
      <div className="history">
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
        {/* Shown with "Choose" only, and never for a preset without a history */}
        <div
          className="controls lists"
          style={shownWhen(choice.history === "choose" && takesHistory(choice.preset))}
        >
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
      </div>
    </fieldset>
  )
}

// Whether "Start" would load just what this exercise asks for; power and hours count with "choose" only
const chosen = (choice: SessionChoice, asked: SessionChoice) =>
  choice.preset === asked.preset &&
  choice.history === asked.history &&
  (asked.history !== "choose" || (choice.power === asked.power && choice.hours === asked.hours))

const OWN_START = "A start of your own, without a goal."

// All texts lie on each other, so that there is room for the longest one
function Exercises({ choice, onChoice }: ChoiceProps) {
  const picked = EXERCISES.find((exercise) => chosen(choice, exercise.choice))
  return (
    <fieldset>
      <legend>Exercises</legend>
      <div className="exercises">
        <div className="controls">
          {EXERCISES.map((exercise) => (
            <button
              key={exercise.title}
              type="button"
              className="game"
              aria-pressed={exercise === picked}
              onClick={() => onChoice(exercise.choice)}
            >
              {exercise.title}
            </button>
          ))}
        </div>
        <div className="texts">
          {EXERCISES.map((exercise) => (
            <p key={exercise.title} style={shownWhen(exercise === picked)}>
              {exercise.text}
            </p>
          ))}
          <p style={shownWhen(picked === undefined)}>{OWN_START}</p>
        </div>
      </div>
    </fieldset>
  )
}

function Welcome({ onPrivacy }: { onPrivacy: () => void }) {
  return (
    <div className="welcome">
      <h1>PWR Simulator</h1>
      <small title="Version and commit of this build">{__BUILD__}</small>
      <p>Welcome to the control room of a pressurised water reactor.</p>
      <button type="button" onClick={onPrivacy}>
        Privacy
      </button>
    </div>
  )
}

type Props = ChoiceProps & {
  onStart: () => void
  onGuide: (at?: string) => void
  onPrivacy: () => void
  onBack?: () => void
}

export function LandingPage({ choice, onChoice, onStart, onGuide, onPrivacy, onBack }: Props) {
  return (
    <main className="landing">
      <Welcome onPrivacy={onPrivacy} />
      <div className="plate drawing">
        <div className="to-guide">
          <button type="button" className="game" onClick={() => onGuide()}>
            Plant guide
          </button>
          <p>Click a component to read about it.</p>
        </div>
        <PlantDiagram onOpen={onGuide} />
      </div>
      <div className="plate choices">
        <div className="picks">
          <Exercises choice={choice} onChoice={onChoice} />
          <div className="own-choice">
            <Preset choice={choice} onChoice={onChoice} />
            <History choice={choice} onChoice={onChoice} />
          </div>
        </div>
        <div className="go">
          {onBack && (
            <button type="button" className="game" onClick={onBack}>
              Back to session
            </button>
          )}
          <CoveredButton className="start" hazard onClick={onStart}>
            Start
          </CoveredButton>
        </div>
      </div>
    </main>
  )
}

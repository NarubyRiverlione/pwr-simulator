/**
 * The landing page (ADR 0018): a welcome text, the plant diagram (#123), and the preset and the history that a session
 * starts with, with "Start", above the exercises that fill in that choice (#150). The choice is plain data held outside,
 * so it stays when the page is left. "Plant guide" opens the guide, and a component of the diagram opens it at its text.
 * "Back" is there with a session.
 * Its controls are the simulator's and not the plant's.
 */
import { chosenHistory, HISTORY_KINDS, hoursRange, POWER_RANGE } from "../drawStart.ts"
import type { SessionChoice } from "../drawStart.ts"
import { EXERCISES } from "../exercises.ts"
import { PRESET_NAMES, takesHistory } from "../engine/index.ts"
import { OFFERED_PRESETS } from "./offeredPresets.ts"
import { PlantDiagram } from "./PlantDiagram.tsx"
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

// Whether "Start" would load just what this exercise asks for; power and hours count with "choose" only
const chosen = (choice: SessionChoice, asked: SessionChoice) =>
  choice.preset === asked.preset &&
  choice.history === asked.history &&
  (asked.history !== "choose" || (choice.power === asked.power && choice.hours === asked.hours))

function Exercises({ choice, onChoice }: ChoiceProps) {
  return (
    <section className="plate exercises" aria-labelledby="exercises">
      <h2 id="exercises">Exercises</h2>
      <ul>
        {EXERCISES.map((exercise) => (
          <li key={exercise.title}>
            <button
              type="button"
              className="game"
              aria-pressed={chosen(choice, exercise.choice)}
              onClick={() => onChoice(exercise.choice)}
            >
              {exercise.title}
            </button>
            <p>{exercise.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Welcome() {
  return (
    <div className="plate welcome">
      <h1>PWR Simulator</h1>
      <small title="Version and commit of this build">{__BUILD__}</small>
      <p>Welcome to the control room of a pressurised water reactor.</p>
      <p>
        A pressurised water reactor (PWR) is a nuclear reactor where water is under such high pressure that it
        does not boil in the reactor. Steam is generated via a heat exchanger in the secondary loop.
      </p>
      <p>
        The plant is modelled on Sizewell B in the United Kingdom and other public sources. New here? Open the
        plant guide, or try the first exercise.
      </p>
    </div>
  )
}

type Props = ChoiceProps & { onStart: () => void; onGuide: (at?: string) => void; onBack?: () => void }

export function LandingPage({ choice, onChoice, onStart, onGuide, onBack }: Props) {
  return (
    <main className="landing">
      <div className="session">
        <Welcome />
        <div className="plate drawing">
          <PlantDiagram onOpen={onGuide} />
        </div>
        <div className="plate choices">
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
          <div className="controls actions">
            {onBack && (
              <button type="button" className="game" onClick={onBack}>
                Back
              </button>
            )}
            <button type="button" className="game" onClick={() => onGuide()}>
              Plant guide
            </button>
            <button type="button" className="game start" onClick={onStart}>
              Start
            </button>
          </div>
        </div>
      </div>
      <Exercises choice={choice} onChoice={onChoice} />
    </main>
  )
}

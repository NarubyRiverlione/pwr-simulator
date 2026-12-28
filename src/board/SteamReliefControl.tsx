/**
 * The steam relief valve: its opening, the switch for automatic and manual, and the knob for the opening, which works
 * in manual (ADR 0014). In automatic a line says where the valve starts to open.
 */
import { STEAM_RELIEF_OPENS } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"
import { Knob } from "./Knob.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"
import { MODES, OPENING_RATE } from "./valveControls.ts"

export function SteamReliefControl({
  snapshot,
  send,
}: {
  snapshot: Snapshot
  send: (command: Command) => void
}) {
  const { steamReliefValveMode, steamReliefValveOpening } = snapshot
  const opening = `${steamReliefValveOpening.toFixed(0)} %`
  const automatic = steamReliefValveMode === "automatic"
  return (
    <section aria-label="Steam relief valve" className="plate">
      <h2>Steam relief valve</h2>
      <div className="readings">
        <Reading name="Steam relief opening" value={opening}>
          <Scale gauge="steamReliefOpening" value={steamReliefValveOpening} limits={[]} />
        </Reading>
      </div>
      <div className="controls">
        {MODES.map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={steamReliefValveMode === mode}
            onClick={() => send({ type: "setSteamReliefMode", mode })}
          >
            {label}
          </button>
        ))}
      </div>
      {/* An empty line keeps the knob in its place */}
      <p className="note">{automatic ? `Opens by itself from ${STEAM_RELIEF_OPENS} bar` : "\u00a0"}</p>
      <Knob
        label="Relief opening knob"
        value={steamReliefValveOpening}
        text={opening}
        min={0}
        max={100}
        step={1}
        rate={OPENING_RATE}
        refused={automatic}
        onChange={(percent) => send({ type: "setSteamReliefOpening", percent, held: true })}
        onRelease={() => send({ type: "releaseSteamReliefKnob" })}
      />
    </section>
  )
}

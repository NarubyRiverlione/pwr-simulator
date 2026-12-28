/**
 * The steam generation panel (ADR 0015) in four columns: steam and the steam generators with their level, marked with the
 * programmed level; the feedwater valve, automatic or manual, and the start-up feed pump, its flow automatic or manual, each with its knob, which works in manual; the bypass valve with the room on
 * the bypass; and the steam relief valve. The turbine speed and valve are placeholders (ADR 0013).
 */
import { START_UP_FEED_MOST } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"
import { BypassControl } from "./BypassControl.tsx"
import { BypassHeatReading } from "./BypassHeatReading.tsx"
import { formatFixed } from "./format.ts"
import { Knob } from "./Knob.tsx"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { CardDialog, CardToggle } from "./ReferenceCard.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { Scale } from "./Scale.tsx"
import { SteamReliefControl } from "./SteamReliefControl.tsx"
import { MODES } from "./valveControls.ts"

const POSITIONS = ["off", "standby", "on"] as const

// Change per second with the knob turned fully: of the start-up flow in kg/s and of the valve in percent (A)
const FLOW_RATE = 5 // (A)
const VALVE_RATE = 2 // (A)

export function SteamGenerationPanel({
  snapshot,
  send,
  openCard,
  showCard,
}: CardState & {
  snapshot: Snapshot
  send: (command: Command) => void
}) {
  const percent = (value: number) => `${formatFixed(value, 1)} %`
  const set = `${formatFixed(snapshot.startUpFeedSetting, 1)} kg/s`
  const opening = percent(snapshot.feedwaterValveOpening)
  const byValve = snapshot.feedwaterValveMode === "automatic"
  const off = snapshot.startUpFeedSwitch === "off"
  const byPump = snapshot.startUpFeedMode === "automatic"
  // An empty line keeps the knob in its place
  const held = (automatic: boolean) => (automatic ? "Level control holds the programmed level" : "\u00a0")
  return (
    <div className="plate-columns four">
      <div className="plate-column">
        <section aria-label="Steam" className="plate">
          <h2>Steam</h2>
          <div className="readings stacked">
            <Reading name="Steam pressure" value={`${snapshot.steamPressure.toFixed(1)} bar`}>
              <Scale
                gauge="steamPressure"
                value={snapshot.steamPressure}
                limits={snapshot.steamPressureZones}
              />
            </Reading>
            <Reading name="Steam flow" value={`${snapshot.steamFlow.toFixed(0)} kg/s`} />
          </div>
          <div className="controls">
            <Lamp
              name="Steam relief valve lamp"
              lit={snapshot.steamReliefValveOpening > 0}
              state={["Steam relief valve open", "Steam relief valve shut"]}
            />
            <Lamp
              name="Steam safety valve lamp"
              lit={snapshot.steamSafetyValvesOpen > 0}
              state={[
                `${snapshot.steamSafetyValvesOpen} of 5 steam safety valves open`,
                "Steam safety valve shut",
              ]}
            />
          </div>
        </section>
        <section aria-label="Steam generators" className="plate">
          <h2>Steam generators</h2>
          <div className="readings stacked">
            <Reading name="Steam generator level" value={percent(snapshot.steamGeneratorLevel)}>
              <Scale
                gauge="steamGeneratorLevel"
                value={snapshot.steamGeneratorLevel}
                limits={snapshot.steamGeneratorZones}
                mark={snapshot.programmedLevel}
              />
            </Reading>
          </div>
          <div className="readings">
            <Reading name="Programmed level" value={percent(snapshot.programmedLevel)} />
            <Reading name="Feedwater temperature" value={`${snapshot.feedwaterTemperature.toFixed(0)} °C`} />
            <Reading name="Feedwater flow" value={`${snapshot.feedwaterFlow.toFixed(0)} kg/s`} />
          </div>
        </section>
      </div>
      <div className="plate-column">
        <section aria-label="Feedwater valve" className="plate">
          <h2>Feedwater valve</h2>
          <div className="readings">
            <Reading name="Valve opening" value={opening} />
          </div>
          <div className="controls">
            {MODES.map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={snapshot.feedwaterValveMode === mode}
                onClick={() => send({ type: "setFeedwaterValveMode", mode })}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="note">{held(byValve)}</p>
          <Knob
            label="Feedwater valve knob"
            value={snapshot.feedwaterValveOpening}
            text={opening}
            min={0}
            max={100}
            step={0.1}
            rate={VALVE_RATE}
            refused={byValve}
            onChange={(value) => send({ type: "setFeedwaterValveOpening", percent: value, held: true })}
            onRelease={() => send({ type: "releaseFeedwaterKnob" })}
          />
        </section>
        <section aria-label="Start-up feed pump" className="plate">
          <h2>Start-up feed pump</h2>
          <div role="group" aria-label="Pump" className="controls pump-row">
            <Lamp name="Start-up feed pump lamp" lit={snapshot.startUpFeedPump} state={["Running", "Off"]} />
            {POSITIONS.map((position) => (
              <button
                key={position}
                type="button"
                aria-pressed={snapshot.startUpFeedSwitch === position}
                onClick={() => send({ type: "switchStartUpFeedPump", position })}
              >
                {position.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="readings">
            <Reading name="Flow set" value={set} />
          </div>
          <div role="group" aria-label="Flow" className="controls">
            {MODES.map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={!off && snapshot.startUpFeedMode === mode}
                onClick={() => send({ type: "setStartUpFeedMode", mode })}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="note">{held(!off && byPump)}</p>
          <Knob
            label="Start-up flow knob"
            value={snapshot.startUpFeedSetting}
            text={set}
            min={0}
            max={START_UP_FEED_MOST}
            step={0.1}
            rate={FLOW_RATE}
            refused={off || byPump}
            onChange={(flow) => send({ type: "setStartUpFeedFlow", flow, held: true })}
            onRelease={() => send({ type: "releaseStartUpFeedKnob" })}
          />
        </section>
      </div>
      <div className="plate-column">
        <BypassControl snapshot={snapshot} send={send} />
        <section aria-label="Room on the bypass" className="plate">
          <h2>Room on the bypass</h2>
          <CardToggle card="bypass-limit" openCard={openCard} showCard={showCard} />
          <div className="readings">
            <BypassHeatReading {...snapshot} />
          </div>
          <div className="readings">
            <Reading name="Bypass limit" value={percent(snapshot.bypassLimit)} />
            <Reading name="Room left" value={percent(snapshot.bypassRoom)} />
          </div>
        </section>
      </div>
      <div className="plate-column">
        <SteamReliefControl snapshot={snapshot} send={send} />
        <section aria-label="Turbine speed" className="plate">
          <h2>Turbine speed</h2>
          <p className="placeholder">Not installed yet</p>
          <CardDialog card="bypass-limit" openCard={openCard} showCard={showCard} />
        </section>
        <section aria-label="Turbine valve" className="plate">
          <h2>Turbine valve</h2>
          <p className="placeholder">Not installed yet</p>
        </section>
      </div>
    </div>
  )
}

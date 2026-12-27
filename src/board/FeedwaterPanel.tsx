/**
 * The feedwater panel (ADR 0015): three columns. The feed pumps with the deaerator level they draw from; the start-up
 * feed pump with the storage tank it draws from and the knob for its flow; and the steam generators with their level,
 * marked with the programmed level, and the flows, and below them the feedwater valve with its opening and its knob.
 */
import { START_UP_FEED_MOST } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"
import { formatFixed } from "./format.ts"
import { Knob } from "./Knob.tsx"
import { Lamp } from "./Lamp.tsx"
import { PumpRows } from "./PumpRows.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

// Change per second with the knob turned fully: of the start-up flow in kg/s and of the valve in percent (A)
const FLOW_RATE = 5 // (A)
const VALVE_RATE = 2 // (A)

export function FeedwaterPanel({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  const percent = (value: number) => `${formatFixed(value, 1)} %`
  const set = `${formatFixed(snapshot.startUpFeedSetting, 1)} kg/s`
  const opening = percent(snapshot.feedwaterValveOpening)
  return (
    <div className="plate-columns">
      <div className="plate-column">
        <section aria-label="Feed pumps" className="plate">
          <h2>Feed pumps</h2>
          <div className="readings stacked">
            <Reading name="Deaerator level" value={percent(snapshot.deaeratorLevel)}>
              <Scale
                gauge="deaeratorLevel"
                value={snapshot.deaeratorLevel}
                limits={snapshot.condensateZones}
              />
            </Reading>
          </div>
          <PumpRows
            name="Feed pump"
            pumps={snapshot.feedPumps}
            switchPump={(pump, on) => send({ type: "switchFeedPump", pump, on })}
          />
          <div className="readings">
            <Reading name="Feed pump flow" value={`${snapshot.feedPumpFlow.toFixed(0)} kg/s`} />
          </div>
        </section>
      </div>
      <div className="plate-column">
        <section aria-label="Start-up feed pump" className="plate">
          <h2>Start-up feed pump</h2>
          <div className="readings stacked">
            <Reading name="Storage tank" value={`${snapshot.tankContent.toFixed(0)} m³`}>
              <Scale gauge="storageTank" value={snapshot.tankContent} limits={snapshot.condensateZones} />
            </Reading>
          </div>
          <div role="group" aria-label="Pump" className="controls pump-row">
            <span>Pump</span>
            <Lamp name="Start-up feed pump lamp" lit={snapshot.startUpFeedPump} state={["Running", "Off"]} />
            {[false, true].map((on) => (
              <button
                key={String(on)}
                type="button"
                onClick={() => send({ type: "switchStartUpFeedPump", on })}
              >
                {on ? "ON" : "OFF"}
              </button>
            ))}
          </div>
          <div className="readings">
            <Reading name="Flow set" value={set} />
          </div>
          <Knob
            label="Start-up flow knob"
            value={snapshot.startUpFeedSetting}
            text={set}
            min={0}
            max={START_UP_FEED_MOST}
            step={0.1}
            rate={FLOW_RATE}
            onChange={(flow) => send({ type: "setStartUpFeedFlow", flow, held: true })}
            onRelease={() => send({ type: "releaseStartUpFeedKnob" })}
          />
        </section>
      </div>
      <div className="plate-column">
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
          </div>
          <div className="readings">
            <div className="together">
              <Reading name="Feedwater flow" value={`${snapshot.feedwaterFlow.toFixed(0)} kg/s`} />
              <Reading name="Steam flow" value={`${snapshot.steamFlow.toFixed(0)} kg/s`} />
            </div>
          </div>
        </section>
        <section aria-label="Feedwater valve" className="plate">
          <h2>Feedwater valve</h2>
          <div className="readings">
            <Reading name="Valve opening" value={opening} />
          </div>
          <Knob
            label="Feedwater valve knob"
            value={snapshot.feedwaterValveOpening}
            text={opening}
            min={0}
            max={100}
            step={0.1}
            rate={VALVE_RATE}
            onChange={(value) => send({ type: "setFeedwaterValveOpening", percent: value, held: true })}
            onRelease={() => send({ type: "releaseFeedwaterKnob" })}
          />
        </section>
      </div>
    </div>
  )
}

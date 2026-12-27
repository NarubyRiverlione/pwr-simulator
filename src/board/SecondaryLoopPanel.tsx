/**
 * The secondary loop panel in three columns: steam and feedwater, then the bypass valve with the room on the bypass, then
 * the steam relief valve (ADR 0014). The feedwater pumps and the turbine speed and valve are placeholders (ADR 0013).
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { BypassControl } from "./BypassControl.tsx"
import { BypassHeatReading } from "./BypassHeatReading.tsx"
import { formatFixed } from "./format.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { CardDialog, CardToggle } from "./ReferenceCard.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { Scale } from "./Scale.tsx"
import { SteamReliefControl } from "./SteamReliefControl.tsx"

export function SecondaryLoopPanel({
  snapshot,
  send,
  openCard,
  showCard,
}: CardState & {
  snapshot: Snapshot
  send: (command: Command) => void
}) {
  const percent = (value: number) => `${formatFixed(value, 1)} %`
  return (
    <div className="steam-columns">
      <div className="steam-column">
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
        <section aria-label="Feedwater" className="plate">
          <h2>Feedwater</h2>
          <div className="readings stacked">
            <Reading name="Steam generator level" value={percent(snapshot.steamGeneratorLevel)}>
              <Scale
                gauge="steamGeneratorLevel"
                value={snapshot.steamGeneratorLevel}
                limits={snapshot.steamGeneratorZones}
              />
            </Reading>
          </div>
          <div className="readings">
            <Reading name="Feedwater flow" value={`${snapshot.feedwaterFlow.toFixed(0)} kg/s`} />
            <Reading name="Feedwater temperature" value={`${snapshot.feedwaterTemperature.toFixed(0)} °C`} />
          </div>
          <fieldset>
            <legend>Feedwater pumps</legend>
            <p className="placeholder">Not installed yet</p>
          </fieldset>
        </section>
      </div>
      <div className="steam-column">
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
      <div className="steam-column">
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

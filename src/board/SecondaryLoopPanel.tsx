/**
 * The secondary loop panel: the room on the bypass, steam pressure and bypass opening on the wall; on the desk what the
 * bypass controller holds and the steam and feedwater flows. There is nothing to operate yet (ADR 0013).
 */
import type { Snapshot } from "../engine/index.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

export function SecondaryLoopPanel({ snapshot }: { snapshot: Snapshot }) {
  const percent = (value: number) => `${value.toFixed(1)} %`
  return (
    <>
      <div className="wall steam-wall">
        <section aria-label="Room on the bypass" className="plate">
          <h2>Room on the bypass</h2>
          <div className="readings">
            <Reading name="Heat to steam generators" value={percent(snapshot.steamGeneratorHeat)}>
              <Scale
                gauge="bypassHeat"
                value={snapshot.steamGeneratorHeat}
                limits={snapshot.limits}
                limit={snapshot.bypassLimit}
              />
            </Reading>
            <Reading name="Bypass limit" value={percent(snapshot.bypassLimit)} />
            <Reading name="Room left" value={percent(snapshot.bypassRoom)} />
          </div>
        </section>
        <section aria-label="Steam" className="plate">
          <h2>Steam</h2>
          <div className="readings">
            <Reading name="Steam pressure" value={`${snapshot.steamPressure.toFixed(1)} bar`}>
              <Scale gauge="steamPressure" value={snapshot.steamPressure} limits={snapshot.limits} />
            </Reading>
          </div>
        </section>
        <section aria-label="Bypass" className="plate">
          <h2>Bypass</h2>
          <div className="readings">
            <Reading name="Bypass opening" value={`${snapshot.bypassOpening.toFixed(0)} %`}>
              <Scale gauge="bypassOpening" value={snapshot.bypassOpening} limits={snapshot.limits} />
            </Reading>
          </div>
        </section>
      </div>
      <div className="desk">
        <section aria-label="Bypass valve" className="plate">
          <h2>Bypass valve</h2>
          <div className="controls">
            <Lamp name="Bypass mode lamp" lit state={["Automatic", "Manual"]} />
          </div>
          <div className="readings">
            <Reading name="Pressure setpoint" value={`${snapshot.bypassSetpoint.toFixed(1)} bar`} />
          </div>
        </section>
        <section aria-label="Steam and feedwater" className="plate">
          <h2>Steam and feedwater</h2>
          <div className="readings">
            <Reading name="Steam flow" value={`${snapshot.steamFlow.toFixed(0)} kg/s`} />
            <Reading name="Feedwater flow" value={`${snapshot.feedwaterFlow.toFixed(0)} kg/s`} />
          </div>
        </section>
      </div>
    </>
  )
}

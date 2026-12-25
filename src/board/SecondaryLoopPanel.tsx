/**
 * The secondary loop panel: the room on the bypass, steam pressure and bypass opening on the wall; on the desk the
 * bypass valve with its switch and knob, and the steam and feedwater flows (ADR 0013).
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { BypassControl } from "./BypassControl.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

export function SecondaryLoopPanel({
  snapshot,
  send,
}: {
  snapshot: Snapshot
  send: (command: Command) => void
}) {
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
        <BypassControl snapshot={snapshot} send={send} />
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

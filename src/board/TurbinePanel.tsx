/**
 * The turbine page (ADR 0020), a plate per system in three columns: the two oil pumps, each with its pressure under its
 * switch; the shaft, with its speed, the turning gear and a placeholder for the valve; and the seals, with the gland
 * steam valve and its pressure and the condenser pressure. The lower half stays free for the run-up.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

// A pump, the turning gear or a valve with its lamp and switch
function OnOffSwitch({
  name,
  kind = "Pump",
  state = ["Running", "Off"],
  labels = ["OFF", "ON"],
  running,
  switchTo,
}: {
  name: string
  kind?: string
  // What the lamp reads when running and when not
  state?: [string, string]
  // What the two buttons read, off and on
  labels?: [string, string]
  running: boolean
  switchTo: (on: boolean) => void
}) {
  return (
    <div role="group" aria-label={kind} className="controls pump-row">
      <Lamp name={`${name} lamp`} lit={running} state={state} />
      {[false, true].map((on) => (
        <button key={String(on)} type="button" aria-pressed={running === on} onClick={() => switchTo(on)}>
          {labels[on ? 1 : 0]}
        </button>
      ))}
    </div>
  )
}

export function TurbinePanel({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  return (
    <div className="plate-columns">
      <div className="plate-column">
        <section aria-label="Lube oil pump" className="plate">
          <h2>Lube oil pump</h2>
          <OnOffSwitch
            name="Lube oil pump"
            running={snapshot.lubeOilPump}
            switchTo={(on) => send({ type: "switchLubeOilPump", on })}
          />
          <div className="readings stacked">
            <Reading name="Lube oil pressure" value={`${snapshot.lubeOilPressure.toFixed(1)} bar`}>
              <Scale
                gauge="lubeOilPressure"
                value={snapshot.lubeOilPressure}
                limits={snapshot.turbineOilZones}
              />
            </Reading>
          </div>
        </section>
        <section aria-label="Jacking oil pump" className="plate">
          <h2>Jacking oil pump</h2>
          <OnOffSwitch
            name="Jacking oil pump"
            running={snapshot.jackingOilPump}
            switchTo={(on) => send({ type: "switchJackingOilPump", on })}
          />
          <div className="readings stacked">
            <Reading name="Jacking oil pressure" value={`${snapshot.jackingOilPressure.toFixed(0)} bar`}>
              <Scale
                gauge="jackingOilPressure"
                value={snapshot.jackingOilPressure}
                limits={snapshot.turbineOilZones}
              />
            </Reading>
          </div>
        </section>
      </div>
      <div className="plate-column">
        <section aria-label="Turbine speed" className="plate">
          <h2>Turbine speed</h2>
          <div className="readings stacked">
            {/* Rounded up, so that 0 means a standing rotor */}
            <Reading name="Rotor speed" value={`${Math.ceil(snapshot.rotorSpeed)} rpm`} />
          </div>
        </section>
        <section aria-label="Turning gear" className="plate">
          <h2>Turning gear</h2>
          <OnOffSwitch
            name="Turning gear"
            kind="Gear"
            state={["Turning", "Off"]}
            running={snapshot.turningGear}
            switchTo={(on) => send({ type: "switchTurningGear", on })}
          />
        </section>
        <section aria-label="Turbine valve" className="plate">
          <h2>Turbine valve</h2>
          <p className="placeholder">Not installed yet</p>
        </section>
      </div>
      <div className="plate-column">
        <section aria-label="Gland steam" className="plate">
          <h2>Gland steam</h2>
          <OnOffSwitch
            name="Gland steam"
            kind="Valve"
            state={["Open", "Shut"]}
            labels={["SHUT", "OPEN"]}
            running={snapshot.glandSteam}
            switchTo={(open) => send({ type: "switchGlandSteam", open })}
          />
          <div className="readings stacked">
            <Reading name="Gland steam pressure" value={`${snapshot.glandSteamPressure.toFixed(0)} mbar`}>
              <Scale gauge="glandSteamPressure" value={snapshot.glandSteamPressure} limits={[]} />
            </Reading>
          </div>
        </section>
        <section aria-label="Condenser" className="plate">
          <h2>Condenser</h2>
          <div className="readings stacked">
            <Reading name="Condenser pressure" value={`${snapshot.condenserPressure.toFixed(0)} mbar`}>
              <Scale
                gauge="condenserPressure"
                value={snapshot.condenserPressure}
                limits={snapshot.condenserPressureZones}
              />
            </Reading>
          </div>
        </section>
      </div>
    </div>
  )
}

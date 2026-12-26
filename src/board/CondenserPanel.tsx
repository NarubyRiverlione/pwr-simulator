/**
 * The condenser panel (ADR 0014): a wall of five readings and a desk with the cooling water pumps, the vacuum pumps with
 * the lamp of the condenser shut-off, and the hotwell valves. What is not built yet is a placeholder.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

const POSITIONS = ["off", "standby", "on"] as const

const PLACEHOLDER = <p className="placeholder">Not installed yet</p>

function Placeholder({ name }: { name: string }) {
  return (
    <section aria-label={name} className="plate">
      <h2>{name}</h2>
      {PLACEHOLDER}
    </section>
  )
}

export function CondenserPanel({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  return (
    <>
      <div className="wall condenser-wall">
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
        <section aria-label="Temperature" className="plate">
          <h2>Temperature</h2>
          <div className="readings stacked">
            <Reading name="Condenser temperature" value={`${snapshot.condenserTemperature.toFixed(1)} °C`} />
          </div>
        </section>
        <Placeholder name="Hotwell" />
        <Placeholder name="Tank" />
        <Placeholder name="Feedwater" />
      </div>
      <div className="desk condenser-desk">
        <section aria-label="Cooling water pumps" className="plate">
          <h2>Cooling water pumps</h2>
          {snapshot.coolingWaterPumps.map((running, pump) => (
            <div key={pump} role="group" aria-label={`Pump ${pump + 1}`} className="controls pump-row">
              <span>Pump {pump + 1}</span>
              <Lamp name={`Cooling water pump ${pump + 1} lamp`} lit={running} state={["Running", "Off"]} />
              <button type="button" onClick={() => send({ type: "switchCoolingWaterPump", pump, on: false })}>
                OFF
              </button>
              <button type="button" onClick={() => send({ type: "switchCoolingWaterPump", pump, on: true })}>
                ON
              </button>
            </div>
          ))}
          <div className="readings">
            <Reading name="Cooling water flow" value={`${snapshot.coolingWaterFlow.toFixed(1)} m³/s`} />
          </div>
        </section>
        <section aria-label="Vacuum pumps" className="plate">
          <h2>Vacuum pumps</h2>
          {snapshot.vacuumPumps.map((running, pump) => (
            <div key={pump} role="group" aria-label={`Pump ${pump + 1}`} className="controls pump-row">
              <span>Pump {pump + 1}</span>
              <Lamp name={`Vacuum pump ${pump + 1} lamp`} lit={running} state={["Running", "Off"]} />
              {POSITIONS.map((position) => (
                <button
                  key={position}
                  type="button"
                  aria-pressed={snapshot.vacuumSwitches[pump] === position}
                  onClick={() => send({ type: "switchVacuumPump", pump, position })}
                >
                  {position.toUpperCase()}
                </button>
              ))}
            </div>
          ))}
          <div className="controls">
            <Lamp
              name="Condenser shut-off lamp"
              lit={snapshot.condenserShutOff}
              state={["Bypass shut off", "Bypass available"]}
            />
          </div>
        </section>
        <Placeholder name="Hotwell valves" />
      </div>
    </>
  )
}

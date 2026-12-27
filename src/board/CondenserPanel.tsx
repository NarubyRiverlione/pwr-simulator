/**
 * The condenser panel (ADR 0014): a wall of five readings and a desk with the cooling water pumps, the vacuum pumps with
 * the lamp of the condenser shut-off, and the hotwell valves with their flows. The condensate pumps are not built yet: a placeholder.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { CardDialog, CardToggle } from "./ReferenceCard.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { Scale } from "./Scale.tsx"

const POSITIONS = ["off", "standby", "on"] as const

const VALVE_POSITIONS = ["auto", "open", "shut"] as const
const VALVES = [
  { valve: "makeup", name: "Makeup" },
  { valve: "reject", name: "Reject" },
] as const

export function CondenserPanel({
  snapshot,
  send,
  openCard,
  showCard,
}: CardState & {
  snapshot: Snapshot
  send: (command: Command) => void
}) {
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
        <section aria-label="Hotwell" className="plate">
          <h2>Hotwell</h2>
          <div className="readings stacked">
            <Reading name="Hotwell level" value={`${snapshot.hotwellLevel.toFixed(1)} %`}>
              <Scale gauge="hotwellLevel" value={snapshot.hotwellLevel} limits={snapshot.condensateZones} />
            </Reading>
          </div>
        </section>
        <section aria-label="Tank" className="plate">
          <h2>Tank</h2>
          <div className="readings stacked">
            <Reading name="Storage tank" value={`${snapshot.tankContent.toFixed(0)} m³`}>
              <Scale gauge="storageTank" value={snapshot.tankContent} limits={snapshot.condensateZones} />
            </Reading>
          </div>
        </section>
        <section aria-label="Feedwater" className="plate">
          <h2>Feedwater</h2>
          <div className="readings stacked">
            {/* Adding 0 turns a rounded -0 into 0 */}
            <Reading name="Feedwater heating" value={`${Math.round(snapshot.feedwaterHeating) + 0} MW`} />
          </div>
        </section>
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
          <CardToggle card="heat-up" openCard={openCard} showCard={showCard} />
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
          <CardDialog card="heat-up" openCard={openCard} showCard={showCard} />
        </section>
        <section aria-label="Hotwell valves" className="plate">
          <h2>Hotwell valves</h2>
          {VALVES.map(({ valve, name }) => (
            <div key={valve} role="group" aria-label={name} className="controls pump-row">
              <span>{name}</span>
              <output aria-label={`${name} flow`} className="lcd">
                {`${snapshot[`${valve}Flow`].toFixed(0)} kg/s`}
              </output>
              {VALVE_POSITIONS.map((position) => (
                <button
                  key={position}
                  type="button"
                  aria-pressed={snapshot[`${valve}Switch`] === position}
                  onClick={() => send({ type: "switchHotwellValve", valve, position })}
                >
                  {position.toUpperCase()}
                </button>
              ))}
            </div>
          ))}
          <p className="placeholder">Condensate pumps: not installed yet</p>
        </section>
      </div>
    </>
  )
}

/**
 * The condenser panel (ADR 0015): a column per vessel. The condenser with its pressure and temperature, the vacuum pumps
 * with the lamp of the condenser shut-off and the cooling water pumps; the hotwell with the storage tank, the makeup and
 * reject valves and the condensate pumps; and the deaerator with its temperature, pressure, valve and heating, over
 * which the reference card opens, and the feedwater heating.
 */
import type { Command, Snapshot, ValveSwitch } from "../engine/index.ts"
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

// A row for each pump of a set: its lamp and the buttons OFF and ON
function PumpRows({
  name,
  pumps,
  switchPump,
}: {
  name: string
  pumps: readonly boolean[]
  switchPump: (pump: number, on: boolean) => void
}) {
  return pumps.map((running, pump) => (
    <div key={pump} role="group" aria-label={`Pump ${pump + 1}`} className="controls pump-row">
      <span>Pump {pump + 1}</span>
      <Lamp name={`${name} ${pump + 1} lamp`} lit={running} state={["Running", "Off"]} />
      <button type="button" onClick={() => switchPump(pump, false)}>
        OFF
      </button>
      <button type="button" onClick={() => switchPump(pump, true)}>
        ON
      </button>
    </div>
  ))
}

// A valve with a switch: its flow and the buttons AUTO, OPEN and SHUT
function ValveRow({
  name,
  label = name,
  flow,
  position,
  switchValve,
}: {
  name: string
  // The short name on the row, where the plate says the rest
  label?: string
  flow: number
  position: ValveSwitch
  switchValve: (position: ValveSwitch) => void
}) {
  return (
    <div role="group" aria-label={name} className="controls pump-row">
      <span>{label}</span>
      <output aria-label={`${name} flow`} className="lcd">
        {`${flow.toFixed(0)} kg/s`}
      </output>
      {VALVE_POSITIONS.map((next) => (
        <button key={next} type="button" aria-pressed={position === next} onClick={() => switchValve(next)}>
          {next.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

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
    <div className="condenser-columns">
      <div className="condenser-column">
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
            <Reading name="Condenser temperature" value={`${snapshot.condenserTemperature.toFixed(1)} °C`} />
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
        </section>
        <section aria-label="Cooling water pumps" className="plate">
          <h2>Cooling water pumps</h2>
          <PumpRows
            name="Cooling water pump"
            pumps={snapshot.coolingWaterPumps}
            switchPump={(pump, on) => send({ type: "switchCoolingWaterPump", pump, on })}
          />
          <div className="readings">
            <Reading name="Cooling water flow" value={`${snapshot.coolingWaterFlow.toFixed(1)} m³/s`} />
          </div>
        </section>
      </div>
      <div className="condenser-column">
        <section aria-label="Hotwell" className="plate">
          <h2>Hotwell</h2>
          <div className="readings stacked">
            <Reading name="Hotwell level" value={`${snapshot.hotwellLevel.toFixed(1)} %`}>
              <Scale gauge="hotwellLevel" value={snapshot.hotwellLevel} limits={snapshot.condensateZones} />
            </Reading>
            <Reading name="Storage tank" value={`${snapshot.tankContent.toFixed(0)} m³`}>
              <Scale gauge="storageTank" value={snapshot.tankContent} limits={snapshot.condensateZones} />
            </Reading>
          </div>
        </section>
        <section aria-label="Hotwell valves" className="plate">
          <h2>Hotwell valves</h2>
          {VALVES.map(({ valve, name }) => (
            <ValveRow
              key={valve}
              name={name}
              flow={snapshot[`${valve}Flow`]}
              position={snapshot[`${valve}Switch`]}
              switchValve={(position) => send({ type: "switchHotwellValve", valve, position })}
            />
          ))}
        </section>
        <section aria-label="Condensate pumps" className="plate">
          <h2>Condensate pumps</h2>
          <PumpRows
            name="Condensate pump"
            pumps={snapshot.condensatePumps}
            switchPump={(pump, on) => send({ type: "switchCondensatePump", pump, on })}
          />
        </section>
      </div>
      <div className="condenser-column">
        <section aria-label="Deaerator" className="plate">
          <h2>Deaerator</h2>
          <div className="readings stacked">
            <Reading name="Deaerator level" value={`${snapshot.deaeratorLevel.toFixed(1)} %`}>
              <Scale
                gauge="deaeratorLevel"
                value={snapshot.deaeratorLevel}
                limits={snapshot.condensateZones}
              />
            </Reading>
          </div>
          <div className="readings">
            <Reading name="Deaerator temperature" value={`${snapshot.deaeratorTemperature.toFixed(1)} °C`} />
            <Reading name="Deaerator pressure" value={`${snapshot.deaeratorPressure.toFixed(1)} bar`} />
          </div>
          <ValveRow
            name="Deaerator valve"
            label="Valve"
            flow={snapshot.deaeratorFlow}
            position={snapshot.deaeratorSwitch}
            switchValve={(position) => send({ type: "switchDeaeratorValve", position })}
          />
          <div role="group" aria-label="Deaerator heating" className="controls pump-row">
            <span>Heating</span>
            <Lamp name="Deaerator heating lamp" lit={snapshot.deaeratorHeating} state={["On", "Off"]} />
            {[false, true].map((on) => (
              <button
                key={String(on)}
                type="button"
                aria-pressed={snapshot.deaeratorHeating === on}
                onClick={() => send({ type: "switchDeaeratorHeating", on })}
              >
                {on ? "ON" : "OFF"}
              </button>
            ))}
          </div>
          <CardDialog card="heat-up" openCard={openCard} showCard={showCard} />
        </section>
        <section aria-label="Feedwater" className="plate">
          <h2>Feedwater</h2>
          <div className="readings stacked">
            {/* Adding 0 turns a rounded -0 into 0 */}
            <Reading name="Feedwater heating" value={`${Math.round(snapshot.feedwaterHeating) + 0} MW`} />
          </div>
        </section>
      </div>
    </div>
  )
}

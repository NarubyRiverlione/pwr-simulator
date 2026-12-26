/**
 * The primary loop panel: pumps, pressurizer, flow, temperatures, residual heat removal with decay
 * heat, and energy totals.
 * Lamps show the state of the equipment from the snapshot, not the last command.
 */
import type { Command, Snapshot } from "../engine/index.ts"
import { formatFixed, formatPower } from "./format.ts"
import { Lamp } from "./Lamp.tsx"
import { PressurizerControls, PressurizerReadings } from "./PressurizerSection.tsx"
import { Reading } from "./Reading.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { Scale } from "./Scale.tsx"

export function PrimaryLoopPanel({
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
      <div className="wall">
        <PressurizerReadings snapshot={snapshot} openCard={openCard} showCard={showCard} />
        <section aria-label="Coolant" className="plate">
          <h2>Coolant</h2>
          <div className="readings">
            <Reading name="Coolant flow" value={`${snapshot.flow.toFixed(0)} %`}>
              <Scale gauge="flow" value={snapshot.flow} limits={snapshot.limits} />
            </Reading>
            <Reading name="Hot leg" value={`${snapshot.hotLeg.toFixed(1)} °C`} />
            <Reading name="Cold leg" value={`${snapshot.coldLeg.toFixed(1)} °C`} />
            <Reading name="Coolant average" value={`${snapshot.coolantAverage.toFixed(1)} °C`}>
              <Scale gauge="coolantAverage" value={snapshot.coolantAverage} limits={snapshot.limits} />
            </Reading>
            <Reading name="Margin to boiling" value={`${formatFixed(snapshot.marginToBoiling, 1)} K`}>
              <Scale gauge="marginToBoiling" value={snapshot.marginToBoiling} limits={snapshot.limits} />
            </Reading>
            <Reading name="Fuel temperature" value={`${snapshot.fuel.toFixed(1)} °C`} />
          </div>
        </section>
        <section aria-label="Energy" className="plate">
          <h2>Energy since the preset</h2>
          <div className="readings">
            <Reading name="Heat added" value={`${formatFixed(snapshot.energy.added / 1000, 1)} GJ`} />
            <Reading name="Heat removed" value={`${formatFixed(snapshot.energy.removed / 1000, 1)} GJ`} />
            <Reading name="Heat stored" value={`${formatFixed(snapshot.energy.stored / 1000, 1)} GJ`} />
          </div>
        </section>
      </div>
      <div className="desk">
        <section aria-label="Reactor coolant pumps" className="plate">
          <h2>Reactor coolant pumps</h2>
          {snapshot.pumps.map((running, pump) => (
            <fieldset key={pump}>
              <legend>Pump {pump + 1}</legend>
              <div className="controls">
                <Lamp name={`Pump ${pump + 1} lamp`} lit={running} state={["Running", "Off"]} />
                <button type="button" onClick={() => send({ type: "switchPump", pump, on: true })}>
                  Start pump {pump + 1}
                </button>
                <button type="button" onClick={() => send({ type: "switchPump", pump, on: false })}>
                  Stop pump {pump + 1}
                </button>
              </div>
            </fieldset>
          ))}
        </section>
        <PressurizerControls snapshot={snapshot} send={send} />
        <section aria-label="Residual heat removal" className="plate">
          <h2>Residual heat removal</h2>
          <div className="readings">
            <Reading name="Decay heat" value={formatPower(snapshot.decayHeat)} />
          </div>
          <div className="controls">
            <Lamp
              name="RHR in service lamp"
              lit={snapshot.residualHeatRemoval}
              state={["In service", "Out of service"]}
            />
            <Lamp
              name="RHR blocked lamp"
              lit={snapshot.residualHeatRemovalBlocked}
              state={["Blocked", "Not blocked"]}
            />
          </div>
          <div className="controls">
            <button type="button" onClick={() => send({ type: "switchResidualHeatRemoval", on: true })}>
              RHR on
            </button>
            <button type="button" onClick={() => send({ type: "switchResidualHeatRemoval", on: false })}>
              RHR off
            </button>
          </div>
        </section>
      </div>
    </>
  )
}

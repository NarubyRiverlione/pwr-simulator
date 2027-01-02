/**
 * The turbine page (ADR 0020, 0021) in two rows. Above, the support systems, a plate each: the two oil pumps and the
 * turning gear, the gland steam valve, and the condenser pressure. Below, the run-up from left to right: the turbine
 * trip with its reset and first cause, the turbine speed with the choice of speed and the overspeed test, the turbine
 * valve, which has no control, and the reheater with its switch (ADR 0023).
 */
import { TURBINE_SPEEDS } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"
import { CoveredButton } from "./CoveredButton.tsx"
import { formatFixed, formatTurbineSpeed } from "./format.ts"
import { Lamp } from "./Lamp.tsx"
import { Reading } from "./Reading.tsx"
import { Scale } from "./Scale.tsx"

type PanelProps = { snapshot: Snapshot; send: (command: Command) => void }

// A lamp where there is one, and a button for each position of a switch, the one it is in pressed
function PositionSwitch<Position extends string | boolean>({
  name,
  kind,
  lamp,
  positions,
  switched,
  running,
  switchTo,
}: {
  name: string
  kind: string
  // What the lamp reads when running and when not; null where the lit button says it all
  lamp: [string, string] | null
  // Each position with what its button reads
  positions: readonly (readonly [Position, string])[]
  // Where the switch is, and what the lamp shows where that can differ
  switched: Position
  running: boolean
  switchTo: (position: Position) => void
}) {
  return (
    <div role="group" aria-label={kind} className="controls pump-row">
      {lamp && <Lamp name={`${name} lamp`} lit={running} state={lamp} />}
      {positions.map(([position, label]) => (
        <button
          key={label}
          type="button"
          aria-pressed={switched === position}
          onClick={() => switchTo(position)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

const LUBE_OIL_POSITIONS = [
  ["off", "OFF"],
  ["standby", "STANDBY"],
  ["on", "ON"],
] as const

// A pump, the turning gear or a valve with a switch of two positions
function OnOffSwitch({
  name,
  kind = "Pump",
  lamp = ["Running", "Off"],
  labels = ["OFF", "ON"],
  switched,
  running = switched,
  switchTo,
}: {
  name: string
  kind?: string
  lamp?: [string, string] | null
  // What the two buttons read, off and on
  labels?: [string, string]
  switched: boolean
  running?: boolean
  switchTo: (on: boolean) => void
}) {
  const positions = [
    [false, labels[0]],
    [true, labels[1]],
  ] as const
  return (
    <PositionSwitch
      name={name}
      kind={kind}
      lamp={lamp}
      positions={positions}
      switched={switched}
      running={running}
      switchTo={switchTo}
    />
  )
}

function SupportSystems({ snapshot, send }: PanelProps) {
  return (
    <div className="turbine-support">
      <section aria-label="Lube oil pump" className="plate">
        <h2>Lube oil pump</h2>
        <PositionSwitch
          name="Lube oil pump"
          kind="Pump"
          lamp={["Running", "Off"]}
          positions={LUBE_OIL_POSITIONS}
          switched={snapshot.lubeOilSwitch}
          running={snapshot.lubeOilPump}
          switchTo={(position) => send({ type: "switchLubeOilPump", position })}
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
          switched={snapshot.jackingOilPump}
          running={snapshot.jackingOilPumpRunning}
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
      <section aria-label="Turning gear" className="plate">
        <h2>Turning gear</h2>
        <OnOffSwitch
          name="Turning gear"
          kind="Gear"
          lamp={["Engaged", "Disengaged"]}
          switched={snapshot.turningGear}
          running={snapshot.turningGearEngaged}
          switchTo={(on) => send({ type: "switchTurningGear", on })}
        />
      </section>
      <section aria-label="Gland steam" className="plate">
        <h2>Gland steam</h2>
        <OnOffSwitch
          name="Gland steam"
          kind="Valve"
          lamp={null}
          labels={["SHUT", "OPEN"]}
          switched={snapshot.glandSteam}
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
  )
}

// What the trip plate reads: why the turbine is tripped, or that it has not been reset in this preset
function firstCause({ turbineTripped, turbineTripCause }: Snapshot) {
  if (!turbineTripped) return "NONE"
  return turbineTripCause?.toUpperCase() ?? "NOT RESET"
}

function RunUp({ snapshot, send }: PanelProps) {
  return (
    <div className="turbine-run-up">
      <section aria-label="Turbine trip" className="plate">
        <h2>Turbine trip</h2>
        <div className="controls">
          <Lamp name="Turbine trip lamp" lit={snapshot.turbineTripped} state={["Tripped", "Reset"]} />
        </div>
        <div className="controls">
          <CoveredButton onClick={() => send({ type: "tripTurbine" })}>TRIP</CoveredButton>
          <button type="button" onClick={() => send({ type: "resetTurbine" })}>
            RESET
          </button>
        </div>
        <div className="readings stacked">
          <Reading name="First cause" value={firstCause(snapshot)} />
        </div>
      </section>
      <section aria-label="Turbine speed" className="plate">
        <h2>Turbine speed</h2>
        <div className="readings stacked">
          <Reading name="Turbine speed" value={formatTurbineSpeed(snapshot.rotorSpeed)} />
        </div>
        <div role="group" aria-labelledby="run-up-to" className="controls">
          <span id="run-up-to">Run up to</span>
          {TURBINE_SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              aria-pressed={snapshot.turbineSpeedSetting === speed}
              onClick={() => send({ type: "setTurbineSpeed", speed })}
            >
              {speed}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={snapshot.turbineSpeedSetting === "overspeed"}
            onClick={() => send({ type: "setTurbineSpeed", speed: "overspeed" })}
          >
            OVERSPEED TEST
          </button>
        </div>
      </section>
      <section aria-label="Turbine valve" className="plate">
        <h2>Turbine valve</h2>
        <div className="readings">
          <Reading name="Turbine valve opening" value={`${formatFixed(snapshot.turbineValveOpening, 1)} %`} />
          <Reading name="Turbine steam flow" value={`${snapshot.turbineSteamFlow.toFixed(0)} kg/s`} />
        </div>
      </section>
      <Reheater snapshot={snapshot} send={send} />
    </div>
  )
}

function Reheater({ snapshot, send }: PanelProps) {
  const { lowPressureInletTemperature: temperature, exhaustMoisture: moisture } = snapshot
  return (
    <section aria-label="Reheater" className="plate">
      <h2>Reheater</h2>
      <OnOffSwitch
        name="Reheater steam"
        kind="Valve"
        lamp={["Steam", "Off"]}
        switched={snapshot.reheaterSteam}
        running={snapshot.reheaterFlow > 0}
        switchTo={(on) => send({ type: "switchReheaterSteam", on })}
      />
      <div className="readings">
        <Reading
          name="LP inlet temperature"
          value={temperature === null ? "--- °C" : `${temperature.toFixed(0)} °C`}
        />
        <Reading
          name="Exhaust moisture"
          value={moisture === null ? "--- %" : `${formatFixed(moisture, 1)} %`}
        >
          <Scale
            gauge="exhaustMoisture"
            value={moisture ?? 0}
            off={moisture === null}
            limits={snapshot.exhaustMoistureZones}
          />
        </Reading>
      </div>
    </section>
  )
}

export function TurbinePanel({ snapshot, send }: PanelProps) {
  return (
    <>
      <SupportSystems snapshot={snapshot} send={send} />
      <RunUp snapshot={snapshot} send={send} />
    </>
  )
}

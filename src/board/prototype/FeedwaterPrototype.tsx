/**
 * PROTOTYPE, throwaway: where do the steam generator level, the feedwater controls and the deaerator go (ADR 0015)?
 * Three layouts of "Secondary loop" and "Condenser", switchable by `?variant=`, inside the real board.
 * A: on the pages as they are: feedwater fills the first column of "Secondary loop", the deaerator joins the wall and desk of "Condenser".
 * B: a page of its own, "Feedwater", with the whole water path from left to right; the other two pages stay almost as they are.
 * C: "Secondary loop" becomes a wall and a desk built around the level; "Condenser" becomes three columns, one per vessel.
 * D: the mix the owner asked for: "Secondary loop" of B, "Condenser" of C, and "Feedwater" without what C's "Condenser" has.
 * The overview is the same in all.
 */
import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import type { Command, Snapshot } from "../../engine/index.ts"
import { BypassControl } from "../BypassControl.tsx"
import { BypassHeatReading } from "../BypassHeatReading.tsx"
import { Knob } from "../Knob.tsx"
import { Lamp } from "../Lamp.tsx"
import { goTo } from "../pages.ts"
import type { Page } from "../pages.ts"
import { Reading } from "../Reading.tsx"
import { ReferenceCard } from "../ReferenceCard.tsx"
import type { CardState } from "../ReferenceCard.tsx"
import { Scale } from "../Scale.tsx"
import { SteamReliefControl } from "../SteamReliefControl.tsx"
import {
  change,
  deaeratorLevel,
  feedFlow,
  feedTemperature,
  follow,
  levelOf,
  pressureOf,
  programmed,
  SITUATIONS,
  START_UP_FULL,
  usePlant,
  warnings,
} from "./model.ts"
import type { Plant, Valve } from "./model.ts"
import "./prototype.css"

const VARIANTS = {
  A: "On the pages as they are",
  B: "A page Feedwater",
  C: "Built around the level",
  D: "Mix of B and C",
} as const
export type Variant = keyof typeof VARIANTS
const KEYS = Object.keys(VARIANTS) as Variant[]
type Send = (command: Command) => void
type PageProps = CardState & { s: Snapshot; send: Send }

export function useVariant(): [Variant, (next: Variant) => void] {
  const [variant, setVariant] = useState<Variant>(() => {
    const asked = new URLSearchParams(window.location.search).get("variant")
    return KEYS.find((key) => key === asked) ?? "D"
  })
  return [
    variant,
    (next) => {
      const url = new URL(window.location.href)
      url.searchParams.set("variant", next)
      window.history.replaceState(null, "", url)
      setVariant(next)
    },
  ]
}

const Plate = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name} className="plate">
    <h2>{name}</h2>
    {children}
  </section>
)

// Percent, with a yellow band at each end, and a mark at the programmed level if there is one
function Gauge({ value, low, high, mark }: { value: number; low?: number; high?: number; mark?: number }) {
  return (
    <span className="scale" style={{ display: "block" }}>
      {low !== undefined && <span className="band-alarm" style={{ left: 0, width: `${low}%` }} />}
      {high !== undefined && (
        <span className="band-alarm" style={{ left: `${high}%`, width: `${100 - high}%` }} />
      )}
      {mark !== undefined && <span className="p-mark" style={{ left: `${mark}%` }} />}
      <span className="needle" style={{ left: `${value}%` }} />
    </span>
  )
}

const Level = ({ p, mark }: { p: Plant; mark?: boolean }) => (
  <Reading name="Steam generator level" value={`${levelOf(p).toFixed(1)} %`}>
    <Gauge value={levelOf(p)} low={25} high={60} {...(mark ? { mark: programmed(p.load) } : {})} />
  </Reading>
)
const Programmed = ({ p }: { p: Plant }) => (
  <Reading name="Programmed level" value={`${programmed(p.load).toFixed(1)} %`} />
)
const FeedFlow = ({ p }: { p: Plant }) => (
  <Reading name="Feedwater flow" value={`${feedFlow(p).toFixed(1)} kg/s`} />
)
const FeedTemperature = ({ p }: { p: Plant }) => (
  <Reading name="Feedwater temperature" value={`${feedTemperature(p).toFixed(0)} °C`} />
)
const FeedHeat = ({ p }: { p: Plant }) => (
  <Reading name="Feedwater heating" value={`${p.heat.toFixed(0)} MW`} />
)
const SteamFlow = ({ s }: { s: Snapshot }) => (
  <Reading name="Steam flow" value={`${s.steamFlow.toFixed(1)} kg/s`} />
)
const SteamPressure = ({ s }: { s: Snapshot }) => (
  <Reading name="Steam pressure" value={`${s.steamPressure.toFixed(1)} bar`}>
    <Scale gauge="steamPressure" value={s.steamPressure} limits={s.steamPressureZones} />
  </Reading>
)
const DeaeratorLevel = ({ p }: { p: Plant }) => (
  <Reading name="Deaerator level" value={`${deaeratorLevel(p).toFixed(1)} %`}>
    <Gauge value={deaeratorLevel(p)} low={30} high={70} />
  </Reading>
)
const DeaeratorTemperature = ({ p }: { p: Plant }) => (
  <Reading name="Deaerator temperature" value={`${p.temperature.toFixed(0)} °C`} />
)
const DeaeratorPressure = ({ p }: { p: Plant }) => (
  <Reading name="Deaerator pressure" value={`${pressureOf(p).toFixed(1)} bar`} />
)
const HotwellLevel = ({ s }: { s: Snapshot }) => (
  <Reading name="Hotwell level" value={`${s.hotwellLevel.toFixed(1)} %`}>
    <Scale gauge="hotwellLevel" value={s.hotwellLevel} limits={s.condensateZones} />
  </Reading>
)
const Tank = ({ s }: { s: Snapshot }) => (
  <Reading name="Storage tank" value={`${s.tankContent.toFixed(0)} m³`}>
    <Scale gauge="storageTank" value={s.tankContent} limits={s.condensateZones} />
  </Reading>
)
const CondenserPressure = ({ s }: { s: Snapshot }) => (
  <Reading name="Condenser pressure" value={`${s.condenserPressure.toFixed(0)} mbar`}>
    <Scale gauge="condenserPressure" value={s.condenserPressure} limits={s.condenserPressureZones} />
  </Reading>
)
const CondenserTemperature = ({ s }: { s: Snapshot }) => (
  <Reading name="Condenser temperature" value={`${s.condenserTemperature.toFixed(1)} °C`} />
)

function Switch<T extends string>(props: {
  options: readonly T[]
  value: T | null
  onPick: (value: T) => void
}) {
  return props.options.map((option) => (
    <button
      key={option}
      type="button"
      aria-pressed={props.value === option}
      onClick={() => props.onPick(option)}
    >
      {option.toUpperCase()}
    </button>
  ))
}

// A lamp for what runs, OFF and ON
const OnOff = (props: {
  name: string
  on: boolean
  onPick: (on: boolean) => void
  states?: [string, string]
}) => (
  <div role="group" aria-label={props.name} className="controls pump-row">
    <span>{props.name}</span>
    <Lamp name={`${props.name} lamp`} lit={props.on} state={props.states ?? ["Running", "Off"]} />
    <Switch options={["off", "on"]} value={null} onPick={(next) => props.onPick(next === "on")} />
  </div>
)

const pumpRows = (list: boolean[], pick: (next: boolean[]) => void) =>
  list.map((on, i) => (
    <OnOff
      key={i}
      name={`Pump ${i + 1}`}
      on={on}
      onPick={(next) => pick(list.map((old, j) => (j === i ? next : old)))}
    />
  ))
const CondensatePumps = ({ p }: { p: Plant }) =>
  pumpRows(p.condensate, (condensate) => change({ condensate }))
const FeedPumps = ({ p }: { p: Plant }) => pumpRows(p.feed, (feed) => change({ feed }))

const VALVES: readonly Valve[] = ["auto", "open", "shut"]
const ValveRow = (props: { name: string; flow: number; value: Valve; onPick: (value: Valve) => void }) => (
  <div role="group" aria-label={props.name} className="controls pump-row">
    <span>{props.name}</span>
    <output className="lcd">{`${props.flow.toFixed(0)} kg/s`}</output>
    <Switch options={VALVES} value={props.value} onPick={props.onPick} />
  </div>
)
const DeaeratorValve = ({ p, name = "Valve" }: { p: Plant; name?: string }) => (
  <ValveRow
    name={name}
    flow={p.condensateFlow}
    value={p.deaeratorValve}
    onPick={(deaeratorValve) => change({ deaeratorValve })}
  />
)
const Heating = ({ p }: { p: Plant }) => (
  <OnOff name="Heating" on={p.heating} states={["On", "Off"]} onPick={(heating) => change({ heating })} />
)
const HotwellValves = ({ s, send }: { s: Snapshot; send: Send }) => (
  <>
    <ValveRow
      name="Makeup"
      flow={s.makeupFlow}
      value={s.makeupSwitch}
      onPick={(position) => send({ type: "switchHotwellValve", valve: "makeup", position })}
    />
    <ValveRow
      name="Reject"
      flow={s.rejectFlow}
      value={s.rejectSwitch}
      onPick={(position) => send({ type: "switchHotwellValve", valve: "reject", position })}
    />
  </>
)

const none = () => undefined
const FeedKnob = ({ p }: { p: Plant }) => (
  <Knob
    label="Feedwater valve knob"
    value={p.valve}
    text={`${p.valve.toFixed(1)} %`}
    min={0}
    max={100}
    step={0.1}
    rate={8}
    onChange={(valve) => change({ valve })}
    onRelease={none}
  />
)
const StartUpKnob = ({ p }: { p: Plant }) => (
  <Knob
    label="Start-up flow knob"
    value={p.startUpDemand}
    text={`${p.startUpDemand.toFixed(1)} kg/s`}
    min={0}
    max={START_UP_FULL}
    step={0.1}
    rate={8}
    onChange={(startUpDemand) => change({ startUpDemand })}
    onRelease={none}
  />
)
const Opening = ({ p, scale }: { p: Plant; scale?: boolean }) => (
  <Reading name="Valve opening" value={`${p.valve.toFixed(1)} %`}>
    {scale && <Gauge value={p.valve} />}
  </Reading>
)
const StartUpSet = ({ p }: { p: Plant }) => (
  <Reading name="Start-up flow set" value={`${p.startUpDemand.toFixed(1)} kg/s`} />
)
const StartUpSwitch = ({ p }: { p: Plant }) => (
  <OnOff name="Start-up" on={p.startUp} onPick={(startUp) => change({ startUp })} />
)

const CoolingPumps = ({ s, send }: { s: Snapshot; send: Send }) => (
  <>
    {s.coolingWaterPumps.map((on, pump) => (
      <OnOff
        key={pump}
        name={`Pump ${pump + 1}`}
        on={on}
        onPick={(next) => send({ type: "switchCoolingWaterPump", pump, on: next })}
      />
    ))}
    <div className="readings">
      <Reading name="Cooling water flow" value={`${s.coolingWaterFlow.toFixed(1)} m³/s`} />
    </div>
  </>
)
const VacuumPumps = ({ s, send }: { s: Snapshot; send: Send }) => (
  <>
    {s.vacuumPumps.map((on, pump) => (
      <div key={pump} role="group" aria-label={`Vacuum pump ${pump + 1}`} className="controls pump-row">
        <span>Pump {pump + 1}</span>
        <Lamp name={`Vacuum pump ${pump + 1} lamp`} lit={on} state={["Running", "Off"]} />
        <Switch
          options={["off", "standby", "on"]}
          value={s.vacuumSwitches[pump] ?? null}
          onPick={(position) => send({ type: "switchVacuumPump", pump, position })}
        />
      </div>
    ))}
    <div className="controls">
      <Lamp
        name="Condenser shut-off lamp"
        lit={s.condenserShutOff}
        state={["Bypass shut off", "Bypass available"]}
      />
    </div>
  </>
)

const SteamLamps = ({ s }: { s: Snapshot }) => (
  <div className="controls">
    <Lamp
      name="Steam relief valve lamp"
      lit={s.steamReliefValveOpening > 0}
      state={["Steam relief valve open", "Steam relief valve shut"]}
    />
    <Lamp
      name="Steam safety valve lamp"
      lit={s.steamSafetyValvesOpen > 0}
      state={["Steam safety valve open", "Steam safety valve shut"]}
    />
  </div>
)

const Room = ({ s, openCard, showCard }: PageProps) => (
  <section aria-label="Room on the bypass" className="plate">
    <h2>Room on the bypass</h2>
    <ReferenceCard card="bypass-limit" openCard={openCard} showCard={showCard} />
    <div className="readings">
      <BypassHeatReading {...s} />
    </div>
    <div className="readings">
      <Reading name="Bypass limit" value={`${s.bypassLimit.toFixed(1)} %`} />
      <Reading name="Room left" value={`${s.bypassRoom.toFixed(1)} %`} />
    </div>
  </section>
)

const Later = ({ name }: { name: string }) => (
  <Plate name={name}>
    <p className="placeholder">Not installed yet</p>
  </Plate>
)

// A: the plate "Feedwater" takes the level and the valve, and the pumps get a plate below it
function SecondaryA(props: PageProps) {
  const { s, send } = props
  const p = usePlant(s)
  return (
    <div className="steam-columns">
      <div className="steam-column">
        <Plate name="Feedwater">
          <div className="readings">
            <Level p={p} />
          </div>
          <div className="readings">
            <FeedFlow p={p} />
            <FeedTemperature p={p} />
          </div>
          <div className="readings">
            <Opening p={p} />
          </div>
          <FeedKnob p={p} />
        </Plate>
        <Plate name="Feed pumps">
          <FeedPumps p={p} />
          <StartUpSwitch p={p} />
          <div className="readings">
            <StartUpSet p={p} />
          </div>
          <StartUpKnob p={p} />
        </Plate>
      </div>
      <div className="steam-column">
        <Plate name="Steam">
          <div className="readings">
            <SteamPressure s={s} />
            <SteamFlow s={s} />
          </div>
          <SteamLamps s={s} />
        </Plate>
        <BypassControl snapshot={s} send={send} />
      </div>
      <div className="steam-column">
        <Room {...props} />
        <SteamReliefControl snapshot={s} send={send} />
        <Later name="Turbine speed" />
        <Later name="Turbine valve" />
      </div>
    </div>
  )
}

function CondenserA({ s, send }: PageProps) {
  const p = usePlant(s)
  const wall: [string, ReactNode][] = [
    ["Condenser", <CondenserPressure key="a" s={s} />],
    ["Temperature", <CondenserTemperature key="b" s={s} />],
    ["Hotwell", <HotwellLevel key="c" s={s} />],
    ["Tank", <Tank key="d" s={s} />],
    ["Deaerator", <DeaeratorLevel key="e" p={p} />],
    ["Feedwater", <FeedHeat key="f" p={p} />],
  ]
  return (
    <>
      <div className="wall condenser-wall p-six">
        {wall.map(([name, reading]) => (
          <Plate key={name} name={name}>
            <div className="readings stacked">{reading}</div>
          </Plate>
        ))}
      </div>
      <div className="desk p-three">
        <Plate name="Cooling water pumps">
          <CoolingPumps s={s} send={send} />
        </Plate>
        <Plate name="Vacuum pumps">
          <VacuumPumps s={s} send={send} />
        </Plate>
        <Plate name="Hotwell valves">
          <HotwellValves s={s} send={send} />
        </Plate>
        <Plate name="Condensate pumps">
          <CondensatePumps p={p} />
        </Plate>
        <div className="p-wide">
          <Plate name="Deaerator">
            <DeaeratorValve p={p} />
            <Heating p={p} />
            <div className="readings">
              <DeaeratorTemperature p={p} />
              <DeaeratorPressure p={p} />
            </div>
          </Plate>
        </div>
      </div>
    </>
  )
}

// B: the water from left to right on a page of its own
export function FeedwaterB({ s }: { s: Snapshot }) {
  const p = usePlant(s)
  return (
    <div className="steam-columns p-path">
      <div className="steam-column">
        <Plate name="1 Condensate">
          <div className="readings">
            <HotwellLevel s={s} />
          </div>
          <CondensatePumps p={p} />
        </Plate>
        <Plate name="2 Deaerator">
          <div className="readings">
            <DeaeratorLevel p={p} />
          </div>
          <div className="readings">
            <DeaeratorTemperature p={p} />
            <DeaeratorPressure p={p} />
          </div>
          <DeaeratorValve p={p} />
          <Heating p={p} />
        </Plate>
      </div>
      <div className="steam-column">
        <Plate name="3 Feed pumps">
          <FeedPumps p={p} />
          <div className="readings">
            <Reading name="Flow of the feed pumps" value={`${p.mainFlow.toFixed(1)} kg/s`} />
            <FeedHeat p={p} />
          </div>
        </Plate>
        <Plate name="Start-up feed pump">
          <div className="readings">
            <Tank s={s} />
          </div>
          <StartUpSwitch p={p} />
          <div className="readings">
            <StartUpSet p={p} />
          </div>
          <StartUpKnob p={p} />
        </Plate>
      </div>
      <div className="steam-column">
        <Plate name="4 Steam generators">
          <div className="readings">
            <Level p={p} mark />
          </div>
          <div className="readings">
            <Programmed p={p} />
            <FeedTemperature p={p} />
          </div>
          <div className="readings">
            <FeedFlow p={p} />
            <SteamFlow s={s} />
          </div>
        </Plate>
        <Plate name="Feedwater valve">
          <div className="readings">
            <Opening p={p} scale />
          </div>
          <FeedKnob p={p} />
        </Plate>
      </div>
    </div>
  )
}

// D: from the deaerator on; the condensate pumps, the deaerator controls and the heating are on "Condenser"
export function FeedwaterD({ s }: { s: Snapshot }) {
  const p = usePlant(s)
  return (
    <div className="steam-columns">
      <div className="steam-column">
        <Plate name="Feed pumps">
          <div className="readings">
            <DeaeratorLevel p={p} />
          </div>
          <FeedPumps p={p} />
          <div className="readings">
            <Reading name="Flow of the feed pumps" value={`${p.mainFlow.toFixed(1)} kg/s`} />
          </div>
        </Plate>
      </div>
      <div className="steam-column">
        <Plate name="Start-up feed pump">
          <div className="readings">
            <Tank s={s} />
          </div>
          <StartUpSwitch p={p} />
          <div className="readings">
            <StartUpSet p={p} />
          </div>
          <StartUpKnob p={p} />
        </Plate>
      </div>
      <div className="steam-column">
        <Plate name="Steam generators">
          <div className="readings">
            <Level p={p} mark />
          </div>
          <div className="readings">
            <Programmed p={p} />
            <FeedTemperature p={p} />
          </div>
          <div className="readings">
            <FeedFlow p={p} />
            <SteamFlow s={s} />
          </div>
        </Plate>
        <Plate name="Feedwater valve">
          <div className="readings">
            <Opening p={p} scale />
          </div>
          <FeedKnob p={p} />
        </Plate>
      </div>
    </div>
  )
}

function SecondaryB(props: PageProps) {
  const { s, send } = props
  const p = usePlant(s)
  return (
    <div className="steam-columns">
      <div className="steam-column">
        <Plate name="Steam">
          <div className="readings stacked">
            <SteamPressure s={s} />
            <SteamFlow s={s} />
          </div>
          <SteamLamps s={s} />
        </Plate>
        <Plate name="Feedwater">
          <div className="readings">
            <Level p={p} />
          </div>
          <div className="readings">
            <FeedFlow p={p} />
            <FeedTemperature p={p} />
          </div>
        </Plate>
      </div>
      <div className="steam-column">
        <BypassControl snapshot={s} send={send} />
        <Room {...props} />
      </div>
      <div className="steam-column">
        <SteamReliefControl snapshot={s} send={send} />
        <Later name="Turbine speed" />
        <Later name="Turbine valve" />
      </div>
    </div>
  )
}

function CondenserB({ s, send }: PageProps) {
  const wall: [string, ReactNode][] = [
    ["Condenser", <CondenserPressure key="a" s={s} />],
    ["Temperature", <CondenserTemperature key="b" s={s} />],
    ["Hotwell", <HotwellLevel key="c" s={s} />],
    ["Tank", <Tank key="d" s={s} />],
  ]
  return (
    <>
      <div className="wall condenser-wall p-four">
        {wall.map(([name, reading]) => (
          <Plate key={name} name={name}>
            <div className="readings stacked">{reading}</div>
          </Plate>
        ))}
      </div>
      <div className="desk condenser-desk">
        <Plate name="Cooling water pumps">
          <CoolingPumps s={s} send={send} />
        </Plate>
        <Plate name="Vacuum pumps">
          <VacuumPumps s={s} send={send} />
        </Plate>
        <Plate name="Hotwell valves">
          <HotwellValves s={s} send={send} />
        </Plate>
      </div>
    </>
  )
}

// C: what the level needs on one wall, and every hand control of the steam generators on the desk below it
function SecondaryC(props: PageProps) {
  const { s, send } = props
  const p = usePlant(s)
  return (
    <>
      <div className="wall p-level-wall">
        <Plate name="Steam generator level">
          <div className="readings">
            <Level p={p} mark />
            <Programmed p={p} />
          </div>
        </Plate>
        <Plate name="Water in, steam out">
          <div className="readings">
            <FeedFlow p={p} />
            <SteamFlow s={s} />
            <FeedTemperature p={p} />
          </div>
        </Plate>
        <Plate name="Steam">
          <div className="readings">
            <SteamPressure s={s} />
          </div>
          <SteamLamps s={s} />
        </Plate>
      </div>
      <div className="desk p-level-desk">
        <Plate name="Feedwater valve">
          <div className="readings">
            <Opening p={p} scale />
          </div>
          <FeedKnob p={p} />
          <FeedPumps p={p} />
        </Plate>
        <Plate name="Start-up feed pump">
          <div className="readings">
            <StartUpSet p={p} />
          </div>
          <StartUpKnob p={p} />
          <StartUpSwitch p={p} />
        </Plate>
        <BypassControl snapshot={s} send={send} />
        <div className="steam-column">
          <Room {...props} />
          <SteamReliefControl snapshot={s} send={send} />
        </div>
      </div>
    </>
  )
}

function CondenserC({ s, send }: PageProps) {
  const p = usePlant(s)
  return (
    <div className="steam-columns">
      <div className="steam-column">
        <Plate name="Condenser">
          <div className="readings">
            <CondenserPressure s={s} />
            <CondenserTemperature s={s} />
          </div>
        </Plate>
        <Plate name="Vacuum pumps">
          <VacuumPumps s={s} send={send} />
        </Plate>
        <Plate name="Cooling water pumps">
          <CoolingPumps s={s} send={send} />
        </Plate>
      </div>
      <div className="steam-column">
        <Plate name="Hotwell">
          <div className="readings">
            <HotwellLevel s={s} />
            <Tank s={s} />
          </div>
          <HotwellValves s={s} send={send} />
        </Plate>
        <Plate name="Condensate pumps">
          <CondensatePumps p={p} />
        </Plate>
      </div>
      <div className="steam-column">
        <Plate name="Deaerator">
          <div className="readings">
            <DeaeratorLevel p={p} />
          </div>
          <div className="readings">
            <DeaeratorTemperature p={p} />
            <DeaeratorPressure p={p} />
          </div>
          <DeaeratorValve p={p} />
          <Heating p={p} />
        </Plate>
        <Plate name="Feedwater">
          <div className="readings">
            <FeedHeat p={p} />
          </div>
        </Plate>
      </div>
    </div>
  )
}

const SECONDARY = { A: SecondaryA, B: SecondaryB, C: SecondaryC, D: SecondaryB }
const CONDENSER = { A: CondenserA, B: CondenserB, C: CondenserC, D: CondenserC }
export function SecondaryPage({ variant, ...props }: PageProps & { variant: Variant }) {
  const Shown = SECONDARY[variant]
  return <Shown {...props} />
}
export function CondenserPage({ variant, ...props }: PageProps & { variant: Variant }) {
  const Shown = CONDENSER[variant]
  return <Shown {...props} />
}

export function PrototypeBar(props: {
  s: Snapshot
  send: Send
  page: Page
  variant: Variant
  setVariant: (next: Variant) => void
}) {
  const { s, send, page, variant, setVariant } = props
  const p = usePlant(s)
  useEffect(() => follow(s), [s])
  // For a link straight to a state: ?preset=power-10
  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get("preset")
    if (preset !== null) send({ type: "loadPreset", preset } as Command)
  }, [send])
  // The page Feedwater exists in B only
  useEffect(() => {
    if (page === "feedwater" && variant !== "B" && variant !== "D") goTo("secondary")
  }, [page, variant])
  const turn = (by: number) =>
    setVariant(KEYS[(KEYS.indexOf(variant) + by + KEYS.length) % KEYS.length] as Variant)
  const pages: Page[] = [
    "secondary",
    ...(variant === "B" || variant === "D" ? (["feedwater"] as const) : []),
    "condenser",
    "overview",
    "overview-primary",
    "overview-secondary",
  ]
  const lit = warnings(p)
  return (
    <div className="p-bar">
      <button type="button" aria-label="Previous layout" onClick={() => turn(-1)}>
        ◀
      </button>
      <b>
        {variant}: {VARIANTS[variant]}
      </b>
      <button type="button" aria-label="Next layout" onClick={() => turn(1)}>
        ▶
      </button>
      {pages.map((to) => (
        <button key={to} type="button" aria-pressed={page === to} onClick={() => goTo(to)}>
          {to.replace("overview-", "o: ")}
        </button>
      ))}
      |
      {Object.entries(SITUATIONS).map(([name, start]) => (
        <button key={name} type="button" onClick={start}>
          {name}
        </button>
      ))}
      <span>{lit.length === 0 ? "no warnings" : lit.join(", ")}</span>
    </div>
  )
}

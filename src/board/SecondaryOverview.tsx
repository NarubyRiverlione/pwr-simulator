/**
 * The secondary overview (ADR 0015): the steam from the steam generators through the turbines to the condenser, and the
 * water back from the hotwell, with the generator and the grid. It shows where to act or look; the panels have the
 * details. So a value has a readout only when the plant is steered on it, and the levels and the condenser pressure are
 * strips with their warning and trip zones.
 */
import type { ReactNode } from "react"
import {
  CONDENSER_DESIGN_PRESSURE,
  DEAERATOR_NORMAL_LEVEL,
  HOTWELL_NORMAL_LEVEL,
  TANK_VOLUME,
} from "../engine/index.ts"
import type { CondensateZone, Snapshot } from "../engine/index.ts"
import {
  Breaker,
  DeaeratorTank,
  GeneratorCasing,
  Heater,
  HighPressureTurbine,
  LowPressureTurbine,
  Pylon,
  SteamGenerators,
  Vent,
  Vessel,
} from "./componentShapes.tsx"
import { formatFixed, formatReactorPower, formatTurbineSpeed } from "./format.ts"
import { heightIn } from "./levelSpan.ts"
import {
  Diagram,
  Flow,
  Name,
  PartLamp,
  PartLink,
  Pump,
  StateLamp,
  Steam,
  Valve,
  Value,
} from "./overviewParts.tsx"
import type { Page } from "./pages.ts"
import { offProgramme, referenceDifference } from "./referenceDifference.ts"
import { CondenserPressureBar, LevelStrip } from "./zoneStrips.tsx"

type Props = { snapshot: Snapshot }

const STEAM_GENERATOR_LEVEL = { empty: 376, full: 252 }
const DEAERATOR_LEVEL = { empty: 506, full: 430 }
const HOTWELL_LEVEL = { empty: 506, full: 432 }
const TANK_LEVEL = { empty: 568, full: 445 }

const state = (open: boolean) => (open ? "open" : "shut")

const zonesOf = ({ condensateZones }: Snapshot, gauge: CondensateZone["gauge"]) =>
  condensateZones.filter((zone) => zone.gauge === gauge)

// Under the parts, so that a part hides the end of its pipe
function Pipes() {
  return (
    <>
      <Steam d="M545 110 V320 H1040" />
      <Steam d="M838 148 V212 H890" />
      <Steam d="M970 212 H1014 V140" />
      <Steam d="M1065 120 V290" />
      <path className="pipe shaft" d="M850 110 H1000 M1130 110 H1170" />
      <Flow of="feed" d="M1080 480 H140" />
      {/* The start-up feed pump has a line of its own, from the storage tank */}
      <Flow of="feed thin" d="M1365 560 V612 H95 V530" />
      <Flow of="feed thin" d="M1170 446 H1305 M1170 486 H1305" />
      <Flow of="sea" d="M1430 350 H1205 M1205 392 H1430" />
      <path className="air" d="M1205 300 H1430" />
    </>
  )
}

type PumpRowProps = {
  page: Page
  // Of the group, with a link to the same page, and of one pump
  names: { lines: string[]; x: number; y: number; small?: boolean }
  pump: string
  pumps: readonly boolean[]
  x: number
  y: number
  step?: number
  to: "left" | "right"
}

// Pumps beside each other in their pipe, each a link with its state
function PumpRow({ page, names, pump, pumps, x, y, step = 30, to }: PumpRowProps) {
  return (
    <>
      <PartLink page={page} name={names.lines.join(" ")}>
        <Name {...names} className={names.small ? "name small" : "name"} />
      </PartLink>
      {pumps.map((running, index) => (
        <PartLink key={index} page={page} name={`${pump} ${index + 1}: ${running ? "running" : "off"}`}>
          <Pump x={x + index * step} y={y} r={12} running={running} to={to} />
        </PartLink>
      ))}
    </>
  )
}

function ValvePart(props: { page: Page; name: string; open: boolean; children: ReactNode }) {
  return (
    <PartLink page={props.page} name={`${props.name}: ${state(props.open)}`}>
      {props.children}
    </PartLink>
  )
}

function SteamSide({ snapshot }: Props) {
  const { alarms } = snapshot
  const reliefOpen = snapshot.steamReliefValveOpening > 0
  const safetyOpen = snapshot.steamSafetyValvesOpen > 0
  const isolationOpen = snapshot.isolationValveOpening > 0
  const turbineOpen = snapshot.turbineValveOpening > 0
  const bypassOpen = snapshot.bypassOpening > 0
  return (
    <>
      <ValvePart page="steam-generation" name="Steam relief valve" open={reliefOpen}>
        <Vent x={200} from={110} name={["Steam relief", "valve"]} open={reliefOpen} />
      </ValvePart>
      <ValvePart page="steam-generation" name="Steam safety valve" open={safetyOpen}>
        <Vent x={340} from={110} name={["Steam safety", "valve"]} open={safetyOpen} />
      </ValvePart>
      <Steam d="M95 170 V110 H760" />
      {/* Where a line branches off, so that no edge runs across */}
      <Flow of="steam" d="M193 110 H207 M333 110 H347 M538 110 H552" />

      <PartLink page="steam-generation" name="Steam generators" keyAt={[38, 180]}>
        <SteamGenerators water={heightIn(STEAM_GENERATOR_LEVEL, snapshot.steamGeneratorLevel / 100)} />
        <Name x={95} y={204} lines={["Steam", "generators"]} />
      </PartLink>
      <LevelStrip
        name="Steam generator level"
        x={48}
        span={STEAM_GENERATOR_LEVEL}
        value={snapshot.steamGeneratorLevel}
        zones={snapshot.steamGeneratorZones}
        target={snapshot.programmedLevel}
      />
      <PartLamp part="steamGenerator" name="Steam generators" x={150} y={208} alarms={alarms} />
      <Value x={212.5} y={145} name="Steam flow">
        {`${snapshot.steamFlow.toFixed(0)} kg/s`}
      </Value>
      <Value x={186} y={215} name="Steam pressure">
        {`${snapshot.steamPressure.toFixed(1)} bar`}
      </Value>
      <Value x={186} y={267} name="Reactor power">
        {formatReactorPower(snapshot.power)}
      </Value>

      <ValvePart page="steam-generation" name="Isolation valve" open={isolationOpen}>
        <Valve x={440} y={110} open={isolationOpen} />
        <Name x={440} y={142} lines={["Isolation valve"]} />
      </ValvePart>
      <ValvePart page="turbine" name="Turbine valve" open={turbineOpen}>
        <Valve x={695} y={110} open={turbineOpen} />
      </ValvePart>
      <Value x={637.5} y={147} name="Turbine valve">
        {`${formatFixed(snapshot.turbineValveOpening, 1)} %`}
      </Value>
      <ValvePart page="steam-generation" name="Bypass valve" open={bypassOpen}>
        <Valve x={545} y={230} open={bypassOpen} upright />
      </ValvePart>
      <PartLamp part="bypass" name="Bypass valve" x={572} y={230} alarms={alarms} />
      <Value x={412} y={218} name="Bypass valve">
        {`${snapshot.bypassOpening.toFixed(0)} %`}
      </Value>
    </>
  )
}

function TurbineSide({ snapshot }: Props) {
  return (
    <>
      <PartLink page="turbine" name="High pressure turbine" keyAt={[760, 80]}>
        <HighPressureTurbine />
        <Name x={800} y={28} lines={["High pressure", "turbine"]} />
      </PartLink>
      <PartLink page="turbine" name="Low pressure turbine" keyAt={[1000, 58]}>
        <LowPressureTurbine />
        <Name x={1065} y={28} lines={["Low pressure", "turbine"]} />
      </PartLink>
      {/* One lamp for both turbines and what serves them */}
      <PartLamp part="turbine" name="Turbine" x={1146} y={66} alarms={snapshot.alarms} />
      <Value x={867.5} y={62} name="Turbine load">
        {`${formatFixed(snapshot.turbineLoad, 1)} %`}
      </Value>
      <PartLink page="turbine" name="Reheater" keyAt={[882, 186]}>
        <Heater x={878} y={188} width={100} height={48} />
        <Name x={928} y={253} lines={["Reheater"]} />
      </PartLink>
      {/* Right of the pipe down to the condenser */}
      <Value x={1082.5} y={182} name="Turbine speed">
        {formatTurbineSpeed(snapshot.rotorSpeed)}
      </Value>
      <StateLamp
        name="Turbine trip"
        x={1082.5}
        y={232}
        lit={snapshot.turbineTripped}
        state={["Tripped", "Reset"]}
      />
    </>
  )
}

function GeneratorSide({ snapshot }: Props) {
  const { breakerClosed } = snapshot
  return (
    <>
      <PartLink page="generator" name="Generator" keyAt={[1170, 78]}>
        <GeneratorCasing x={1170} y={80} width={110} height={60} />
        <Name x={1225} y={115} lines={["Generator"]} />
      </PartLink>
      <PartLink page="generator" name={`Generator breaker: ${breakerClosed ? "closed" : "open"}`}>
        <Breaker from={1281} to={1384} y={110} closed={breakerClosed} />
        <Name x={1332} y={140} lines={["Breaker"]} className="name small" />
      </PartLink>
      <Pylon />
      <Name x={1394} y={168} lines={["Grid"]} />
      {/* Off load or on the bypass the reference says nothing, so it is yellow only while the warning stands */}
      <PartLink page="generator" name="Off reference">
        <Value
          x={1182.5}
          y={28}
          name="Off reference"
          label="Difference to reference temperature"
          warning={offProgramme(snapshot)}
        >
          {referenceDifference(snapshot).text}
        </Value>
      </PartLink>
      <Value x={1314.5} y={28} name="Electrical output">
        {`${snapshot.electricalOutput.toFixed(0)} MWe`}
      </Value>
    </>
  )
}

function CondenserSide({ snapshot }: Props) {
  const { alarms } = snapshot
  const rejectOpen = snapshot.rejectSwitch === "open" || snapshot.rejectFlow > 0
  const makeupOpen = snapshot.makeupSwitch === "open" || snapshot.makeupFlow > 0
  return (
    <>
      <PartLink page="secondary" name="Condenser" keyAt={[1035, 278]}>
        <Vessel outline="M1035 280 H1210 V415 L1175 432 H1070 L1035 415 Z">
          <path
            className="tube sea"
            d="M1210 350 H1070 C1050 350 1050 392 1070 392 H1210 M1210 362 H1078 C1068 362 1068 380 1078 380 H1210"
          />
        </Vessel>
        <Name x={1112} y={308} lines={["Condenser"]} />
      </PartLink>
      <CondenserPressureBar
        x={1054}
        y={326}
        width={138}
        value={snapshot.condenserPressure}
        zones={snapshot.condenserPressureZones}
        target={CONDENSER_DESIGN_PRESSURE}
      />
      <PartLamp part="condenser" name="Condenser" x={1190} y={302} alarms={alarms} />
      <PartLink page="secondary" name="Hotwell" keyAt={[1065, 434]}>
        <Vessel
          outline="M1070 432 H1175 V506 H1070 Z"
          water={heightIn(HOTWELL_LEVEL, snapshot.hotwellLevel / 100)}
        />
        <Name x={1130} y={480} lines={["Hotwell"]} className="name halo" />
      </PartLink>
      <LevelStrip
        name="Hotwell level"
        x={1077}
        span={HOTWELL_LEVEL}
        value={snapshot.hotwellLevel}
        zones={zonesOf(snapshot, "hotwellLevel")}
        target={HOTWELL_NORMAL_LEVEL}
      />
      <PartLamp part="hotwell" name="Hotwell" x={1160} y={447} alarms={alarms} />

      <PumpRow
        page="secondary"
        names={{ lines: ["Vacuum pumps"], x: 1344, y: 279, small: true }}
        pump="Vacuum pump"
        pumps={snapshot.vacuumPumps}
        x={1310}
        y={300}
        step={34}
        to="right"
      />
      <PumpRow
        page="secondary"
        names={{ lines: ["Cooling water pumps"], x: 1344, y: 331, small: true }}
        pump="Cooling water pump"
        pumps={snapshot.coolingWaterPumps}
        x={1293}
        y={350}
        step={34}
        to="left"
      />

      <PartLink page="secondary" name="Storage tank" keyAt={[1300, 431]}>
        <Vessel
          outline="M1300 440 Q1365 412 1430 440 V568 H1300 Z"
          water={heightIn(TANK_LEVEL, snapshot.tankContent / TANK_VOLUME)}
        />
        <Name x={1372} y={488} lines={["Storage", "tank"]} className="name halo" />
      </PartLink>
      <LevelStrip
        name="Storage tank content"
        x={1307}
        span={TANK_LEVEL}
        value={snapshot.tankContent}
        zones={zonesOf(snapshot, "storageTank")}
        most={TANK_VOLUME}
        unit="m³"
      />
      <ValvePart page="secondary" name="Reject valve" open={rejectOpen}>
        <Valve x={1238} y={446} open={rejectOpen} />
        <Name x={1238} y={427} lines={["Reject"]} />
      </ValvePart>
      <ValvePart page="secondary" name="Makeup valve" open={makeupOpen}>
        <Valve x={1238} y={486} open={makeupOpen} />
        <Name x={1238} y={517} lines={["Makeup"]} />
      </ValvePart>
    </>
  )
}

function FeedwaterSide({ snapshot }: Props) {
  const { alarms } = snapshot
  const deaeratorOpen = snapshot.deaeratorSwitch === "open" || snapshot.deaeratorFlow > 0
  const feedwaterOpen = snapshot.feedwaterValveOpening > 0
  // As a vacuum pump: running or off, a standby that waits being off
  const startUpFeed = snapshot.startUpFeedPump ? "running" : "off"
  return (
    <>
      <PumpRow
        page="secondary"
        names={{ lines: ["Condensate", "pumps"], x: 980, y: 512 }}
        pump="Condensate pump"
        pumps={snapshot.condensatePumps}
        x={950}
        y={480}
        to="left"
      />
      <PartLink page="secondary" name="Low pressure heater" keyAt={[798, 458]}>
        <Heater x={795} y={458} width={90} height={44} />
        <Name x={840} y={520} lines={["Low pressure", "heater"]} className="name small" />
      </PartLink>
      <ValvePart page="secondary" name="Deaerator valve" open={deaeratorOpen}>
        <Valve x={745} y={480} open={deaeratorOpen} />
        <Name x={745} y={442} lines={["Deaerator", "valve"]} className="name small" />
      </ValvePart>
      <PartLink page="secondary" name="Deaerator" keyAt={[548, 436]}>
        <DeaeratorTank water={heightIn(DEAERATOR_LEVEL, snapshot.deaeratorLevel / 100)} />
        <Name x={600} y={455} lines={["Deaerator"]} className="name halo" />
      </PartLink>
      <LevelStrip
        name="Deaerator level"
        x={650}
        span={DEAERATOR_LEVEL}
        value={snapshot.deaeratorLevel}
        zones={zonesOf(snapshot, "deaeratorLevel")}
        target={DEAERATOR_NORMAL_LEVEL}
      />
      <PartLamp part="deaerator" name="Deaerator" x={672} y={414} alarms={alarms} />
      <PumpRow
        page="secondary"
        names={{ lines: ["Feed", "pumps"], x: 485, y: 512 }}
        pump="Feed pump"
        pumps={snapshot.feedPumps}
        x={470}
        y={480}
        to="left"
      />
      <PartLamp part="feedPumps" name="Feed pumps" x={485} y={452} alarms={alarms} />
      <PartLink page="secondary" name="High pressure heater" keyAt={[343, 458]}>
        <Heater x={340} y={458} width={90} height={44} />
        <Name x={385} y={520} lines={["High pressure", "heater"]} className="name small" />
      </PartLink>
      <ValvePart page="steam-generation" name="Feedwater valve" open={feedwaterOpen}>
        <Valve x={250} y={480} open={feedwaterOpen} />
        <Name x={250} y={461} lines={["Feedwater valve"]} />
      </ValvePart>
      <Value x={192.5} y={526} name="Feedwater flow">
        {`${snapshot.feedwaterFlow.toFixed(0)} kg/s`}
      </Value>
      <PartLink page="steam-generation" name={`Start-up feed pump: ${startUpFeed}`}>
        <Pump x={545} y={612} r={12} running={snapshot.startUpFeedPump} to="left" />
        <text className="name start" x={568} y={597}>
          Start-up feed pump
        </text>
      </PartLink>
    </>
  )
}

export function SecondaryOverview({ snapshot }: Props) {
  return (
    <Diagram title="Secondary side of the plant" height={640}>
      <Pipes />
      <SteamSide snapshot={snapshot} />
      <TurbineSide snapshot={snapshot} />
      <GeneratorSide snapshot={snapshot} />
      <CondenserSide snapshot={snapshot} />
      <FeedwaterSide snapshot={snapshot} />
    </Diagram>
  )
}

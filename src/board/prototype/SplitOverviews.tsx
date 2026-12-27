/**
 * PROTOTYPE, throwaway: the overview split in two (experiment of the owner). One diagram of the primary loop, with the reactor,
 * the pressurizer and four separate loops, and one of the secondary loop, with the four steam generators as one steam
 * manifold and everything behind it. The steam generators link the two. The engine has one hot leg, one cold leg, one
 * flow and one level for the four loops, so those are shown once.
 */
import type { ReactNode } from "react"
import type { Snapshot } from "../../engine/index.ts"
import { partCritical, partLamp } from "../alarmParts.ts"
import type { Part } from "../alarmParts.ts"
import { formatFixed, formatReactorPower } from "../format.ts"
import { Value } from "../Overview.tsx"
import type { Page } from "../pages.ts"
import { deaeratorLevel, feedFlow, levelOf, usePlant } from "./model.ts"

const Defs = () => (
  <defs>
    <linearGradient id="lcd-bezel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#55585a" />
      <stop offset="1" stopColor="#f2f2f2" />
    </linearGradient>
    <linearGradient id="lcd-shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#000" stopOpacity="0.4" />
      <stop offset="1" stopColor="#000" stopOpacity="0" />
    </linearGradient>
  </defs>
)

const Part = ({ page, name, children }: { page: Page; name: string; children: ReactNode }) => (
  <a className="part" href={`#${page}`} aria-label={name}>
    {children}
  </a>
)

function Lamp({ s, part, x, y }: { s: Snapshot; part: Part; x: number; y: number }) {
  const state = partLamp(part, s.alarms)
  const critical = partCritical(part, s.alarms) ? " critical" : ""
  return (
    <circle
      role="img"
      aria-label={`${part} alarm: ${state}`}
      className={`part-lamp ${state}${critical}`}
      cx={x}
      cy={y}
      r={10}
    />
  )
}

const Name = ({ x, y, children }: { x: number; y: number; children: string }) => (
  <text className="name" x={x} y={y}>
    {children}
  </text>
)
const Label = ({ x, y, children, left }: { x: number; y: number; children: string; left?: boolean }) => (
  <text className={left ? "valve-name" : "valve-name middle"} x={x} y={y}>
    {children}
  </text>
)

// A valve on a horizontal pipe, or upright on a vertical one
function Valve({ x, y, open, upright }: { x: number; y: number; open: boolean; upright?: boolean }) {
  const shape = upright
    ? `M${x - 13} ${y - 18} H${x + 13} L${x - 13} ${y + 18} H${x + 13} Z`
    : `M${x - 18} ${y - 13} L${x + 18} ${y + 13} V${y - 13} L${x - 18} ${y + 13} Z`
  return <path className={open ? "body valve-open" : "body"} d={shape} />
}

const pumpClass = (on: boolean) => (on ? "pump running" : "pump")

// Pumps side by side in one casing around this centre
function Pumps(props: { on: readonly boolean[]; x: number; y: number; r: number }) {
  const { on, x, y, r } = props
  const pitch = 2 * r + 8
  const width = on.length * pitch + 16
  return (
    <>
      <rect className="body" x={x - width / 2} y={y - r - 9} width={width} height={2 * r + 18} rx={r + 9} />
      {on.map((running, i) => (
        <circle
          key={i}
          className={pumpClass(running)}
          cx={x + (i - (on.length - 1) / 2) * pitch}
          cy={y}
          r={r}
        />
      ))}
    </>
  )
}

// The loops as an X: from the reactor to a steam generator in each corner, the hot leg outside and the cold leg inside
const LOOPS = [
  { right: false, down: false },
  { right: false, down: true },
  { right: true, down: false },
  { right: true, down: true },
] as const

export function PrimaryOverview({ snapshot: s }: { snapshot: Snapshot }) {
  return (
    <svg className="mimic" viewBox="0 0 1440 580">
      <Defs />
      <title>Primary loop diagram</title>
      {LOOPS.map(({ right, down }, i) => {
        // Drawn for the top left corner and mirrored
        const x = (left: number) => (right ? 1440 - left : left)
        const y = (up: number) => (down ? 580 - up : up)
        return (
          <g key={i}>
            <path className="pipe hot" d={`M${x(660)} ${y(228)} L${x(160)} ${y(72)}`} />
            <path className="pipe cold" d={`M${x(660)} ${y(252)} L${x(160)} ${y(148)}`} />
            <Part page="overview-secondary" name={`Steam generator ${i + 1}`}>
              <rect
                className="body"
                x={right ? 1270 : 30}
                y={down ? 370 : 10}
                width={140}
                height={200}
                rx={55}
              />
              <Name x={x(100)} y={y(110) - 4}>
                Steam
              </Name>
              <Name x={x(100)} y={y(110) + 14}>
                {`generator ${i + 1}`}
              </Name>
            </Part>
            <Part page="primary" name={`Reactor coolant pump ${i + 1}`}>
              <circle className={pumpClass(s.pumps[i] ?? false)} cx={x(250)} cy={y(167)} r={22} />
              <Name x={x(250)} y={down ? 382 : 208}>
                {`Pump ${i + 1}`}
              </Name>
            </Part>
          </g>
        )
      })}
      {/* The surge line runs to the hot leg of one loop, not to the reactor; which loop is not sourced */}
      <path className="pipe hot" d="M745 115 V155 H870 V198" />
      {/* Drawn into the reactor; the real one returns to the cold legs */}
      <path className="pipe branch" d="M570 383 V510 H640 M720 470 V370" />

      <Part page="reactor" name="Reactor">
        <rect className="body" x={650} y={200} width={140} height={180} rx={45} />
        <Name x={720} y={295}>
          Reactor
        </Name>
      </Part>
      <Lamp s={s} part="reactor" x={770} y={217} />
      <Value x={305} y={255} name="Power">
        {formatReactorPower(s.power)}
      </Value>
      <Value x={435} y={255} name="Fuel">
        {`${s.fuel.toFixed(0)} °C`}
      </Value>
      <Value x={305} y={308} name="Coolant average">
        {`${s.coolantAverage.toFixed(0)} °C`}
      </Value>
      <Value x={435} y={308} name="Margin to boiling">
        {`${formatFixed(s.marginToBoiling, 0)} K`}
      </Value>
      <Value x={890} y={255} name="Hot leg">
        {`${s.hotLeg.toFixed(0)} °C`}
      </Value>
      <Value x={1020} y={255} name="Delta T">
        {`${formatFixed(s.deltaT, 1)} K`}
      </Value>
      <Value x={890} y={308} name="Cold leg">
        {`${s.coldLeg.toFixed(0)} °C`}
      </Value>
      <Value x={1020} y={308} name="Coolant flow">
        {`${s.flow.toFixed(0)} %`}
      </Value>
      <Lamp s={s} part="pumps" x={1152} y={321} />

      <Part page="primary" name="Pressurizer">
        <rect className="body" x={665} y={8} width={110} height={115} rx={40} />
        <Name x={720} y={70}>
          Pressurizer
        </Name>
      </Part>
      <Lamp s={s} part="pressurizer" x={760} y={24} />
      <Value x={790} y={33} name="Primary pressure">
        {`${s.pressure.toFixed(0)} bar`}
      </Value>
      <Value x={790} y={86} name="Pressurizer level">
        {`${s.pressurizerLevel.toFixed(0)} %`}
      </Value>

      <Part page="primary" name="Residual heat removal">
        <rect className="body" x={630} y={470} width={180} height={90} rx={8} />
        <Name x={720} y={495}>
          Residual heat
        </Name>
        <Name x={720} y={513}>
          removal
        </Name>
      </Part>
      <Value x={635} y={524} width={170}>
        {s.residualHeatRemoval ? "In service" : "Out of service"}
      </Value>
      <Lamp s={s} part="residualHeatRemoval" x={795} y={485} />
    </svg>
  )
}

export function SecondaryOverview({ snapshot: s }: { snapshot: Snapshot }) {
  const p = usePlant(s)
  // What epic 3 brings
  const later = p.turbine ? "" : "later"
  return (
    <svg className="mimic" viewBox="0 0 1440 580">
      <Defs />
      <title>Secondary loop diagram</title>
      {/* Steam: the header, the way to the atmosphere, and the bypass round the turbine */}
      <path className="pipe steam" d="M95 145 V100 H760" />
      <path className="pipe steam" d="M230 100 V20 H310 M230 60 H310" />
      <path className="pipe steam" d="M600 100 V290 H1010" />
      <g className={later}>
        <path className="pipe steam" d="M805 130 V200 H1040 V140 M1095 150 V250" />
        <path className="shaft" d="M850 100 H1000 M1130 100 H1170 M1310 100 H1375" />
      </g>
      {/* Water: down to the hotwell, and back through the deaerator and the heater */}
      <path className="pipe cold" d="M1100 345 V390 M1035 430 H785 M715 470 V510 H130 V465" />
      <path className="pipe cold thin" d="M1360 485 V562 H60 V465" />
      <path className="pipe cold thin" d="M1170 415 H1290 M1170 460 H1290" />
      <path className="pipe cold thin" d="M1190 280 H1425" />
      <path className="pipe branch" d="M1190 325 H1220 V347 H1260" />

      <Part page="overview-primary" name="Steam generators">
        <rect className="body" x={20} y={140} width={150} height={330} rx={60} />
        <Name x={95} y={185}>
          Steam
        </Name>
        <Name x={95} y={203}>
          generators
        </Name>
      </Part>
      <Lamp s={s} part="steamGenerator" x={145} y={160} />
      <Value x={37} y={245} name="Steam pressure">
        {`${s.steamPressure.toFixed(1)} bar`}
      </Value>
      <Value x={37} y={305} name="Steam flow">
        {`${s.steamFlow.toFixed(0)} kg/s`}
      </Value>
      <Value x={37} y={365} name="Level">
        {`${levelOf(p).toFixed(1)} %`}
      </Value>

      <Part page="secondary" name="Steam relief valve">
        <Valve x={270} y={20} open={s.steamReliefValveOpening > 0} />
        <Label x={320} y={25} left>
          Steam relief valve
        </Label>
      </Part>
      <Part page="secondary" name="Steam safety valve">
        <Valve x={270} y={60} open={s.steamSafetyValvesOpen > 0} />
        <Label x={320} y={65} left>
          Steam safety valve
        </Label>
      </Part>
      <g className={later}>
        <Valve x={480} y={100} open={p.turbine} />
        <Label x={480} y={136}>
          Isolation valve
        </Label>
      </g>
      <Part page="secondary" name="Bypass valve">
        <Valve x={600} y={195} open={s.bypassOpening > 0} upright />
      </Part>
      <Lamp s={s} part="bypass" x={627} y={173} />
      <Value x={622} y={210} name="Bypass valve">
        {`${s.bypassOpening.toFixed(0)} %`}
      </Value>

      <g className={later}>
        <Part page="secondary" name="Turbine">
          <Valve x={695} y={100} open={p.turbine} />
          <Label x={695} y={136}>
            Turbine valve
          </Label>
          <path className="body" d="M760 75 L850 50 V150 L760 125 Z" />
          <Name x={808} y={97}>
            HP
          </Name>
          <Name x={808} y={115}>
            turbine
          </Name>
          <rect className="body" x={865} y={172} width={135} height={56} rx={8} />
          <Name x={932} y={196}>
            Separator,
          </Name>
          <Name x={932} y={214}>
            reheater
          </Name>
          <path className="body" d="M1000 65 L1130 30 V170 L1000 135 Z" />
          <Name x={1068} y={88}>
            LP turbine
          </Name>
          <rect className="body" x={1170} y={62} width={140} height={76} rx={8} />
          <Name x={1240} y={87}>
            Generator
          </Name>
          <Name x={1400} y={105}>
            Grid
          </Name>
        </Part>
        <Value x={1008} y={102}>
          {p.turbine ? "3000 rpm" : "—"}
        </Value>
        <Value x={1182} y={102}>
          {p.turbine ? "1198 MW" : "—"}
        </Value>
      </g>
      {!p.turbine && (
        <Label x={1240} y={160}>
          Not installed yet
        </Label>
      )}

      <Part page="condenser" name="Condenser">
        <rect className="body" x={1010} y={245} width={180} height={100} rx={8} />
        <Name x={1100} y={268}>
          Condenser
        </Name>
      </Part>
      <Lamp s={s} part="condenser" x={1172} y={262} />
      <Value x={1035} y={308} name="Condenser pressure">
        {`${s.condenserPressure.toFixed(0)} mbar`}
      </Value>
      <Part page="condenser" name="Cooling water pumps">
        <Pumps on={s.coolingWaterPumps} x={1320} y={280} r={12} />
        <Name x={1320} y={250}>
          Cooling water pumps
        </Name>
      </Part>
      <Part page="condenser" name="Vacuum pumps">
        <Pumps on={s.vacuumPumps} x={1320} y={347} r={12} />
        <Name x={1320} y={318}>
          Vacuum pumps
        </Name>
      </Part>

      <Part page="condenser" name="Hotwell">
        <rect className="body" x={1030} y={385} width={140} height={90} rx={8} />
        <Name x={1100} y={408}>
          Hotwell
        </Name>
      </Part>
      <Lamp s={s} part="hotwell" x={1153} y={402} />
      <Value x={1042} y={437} name="Level">
        {`${s.hotwellLevel.toFixed(1)} %`}
      </Value>
      <Part page="condenser" name="Reject">
        <Valve x={1230} y={415} open={s.rejectFlow > 0} />
        <Label x={1230} y={396}>
          Reject
        </Label>
      </Part>
      <Part page="condenser" name="Makeup">
        <Valve x={1230} y={460} open={s.makeupFlow > 0} />
        <Label x={1230} y={490}>
          Makeup
        </Label>
      </Part>
      <Part page="condenser" name="Storage tank">
        <rect className="body" x={1290} y={395} width={140} height={90} rx={8} />
        <Name x={1360} y={420}>
          Storage tank
        </Name>
      </Part>
      <Value x={1302} y={437}>
        {`${s.tankContent.toFixed(0)} m³`}
      </Value>

      <Part page="condenser" name="Condensate pumps">
        <Pumps on={p.condensate} x={930} y={430} r={14} />
        <Name x={930} y={398}>
          Condensate pumps
        </Name>
      </Part>
      <Part page="condenser" name="Deaerator valve">
        <Valve x={828} y={430} open={p.condensateFlow > 0} />
        <Label x={848} y={466}>
          Deaerator valve
        </Label>
      </Part>
      <Part page="condenser" name="Deaerator">
        <rect className="body" x={645} y={335} width={140} height={140} rx={36} />
        <Name x={715} y={360}>
          Deaerator
        </Name>
      </Part>
      <Value x={657} y={385} name="Level">
        {`${deaeratorLevel(p).toFixed(1)} %`}
      </Value>
      <Value x={657} y={437} name="Temperature">
        {`${p.temperature.toFixed(0)} °C`}
      </Value>

      <Part page="feedwater" name="Feed pumps">
        <Pumps on={p.feed} x={570} y={510} r={18} />
        <Name x={570} y={472}>
          Feed pumps
        </Name>
      </Part>
      <Part page="feedwater" name="High pressure heater">
        <rect className="body" x={375} y={485} width={110} height={50} rx={8} />
        <Name x={430} y={515}>
          Heater
        </Name>
      </Part>
      <Part page="feedwater" name="Feedwater valve">
        <Valve x={270} y={510} open={p.valve > 0} />
        <Label x={270} y={488}>
          Feedwater valve
        </Label>
      </Part>
      <Value x={190} y={430} name="Feedwater flow">
        {`${feedFlow(p).toFixed(0)} kg/s`}
      </Value>
      <Value x={320} y={430} name="Valve opening">
        {`${p.valve.toFixed(1)} %`}
      </Value>
      <Part page="feedwater" name="Start-up feed pump">
        <circle className={pumpClass(p.startUp)} cx={850} cy={562} r={13} />
        <Name x={850} y={541}>
          Start-up feed pump
        </Name>
      </Part>
    </svg>
  )
}

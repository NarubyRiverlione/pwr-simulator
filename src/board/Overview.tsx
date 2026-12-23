/**
 * The plant overview: a diagram of the plant with live values. A part with a panel is a link to it, and every
 * part has a lamp for its alarms. The steam generator has no panel.
 */
import type { ReactNode } from "react"
import type { Snapshot } from "../engine/index.ts"
import { partLamp } from "./alarmParts.ts"
import type { Part } from "./alarmParts.ts"
import { formatPower } from "./format.ts"
import type { Page } from "./pages.ts"

// A value on its own small display; clicks pass through to the part underneath
function Value({ x, y, width = 180, children }: { x: number; y: number; width?: number; children: string }) {
  return (
    <g className="value">
      <rect x={x} y={y} width={width} height={24} rx={3} />
      <text x={x + 8} y={y + 17}>
        {children}
      </text>
    </g>
  )
}

export function Overview({ snapshot }: { snapshot: Snapshot }) {
  const lamp = (part: Part, name: string, x: number, y: number) => {
    const state = partLamp(part, snapshot.alarms)
    const label = `${name} alarm: ${state}`
    return <circle role="img" aria-label={label} className={`part-lamp ${state}`} cx={x} cy={y} r={10} />
  }
  const link = (page: Page, name: string, shape: ReactNode) => (
    <a className="part" href={`#${page}`} aria-label={name}>
      {shape}
    </a>
  )
  // formatPower turns 99.6 into 1.0e+2, so from 10 % the overview shows whole percent
  const power = snapshot.power >= 10 ? `${snapshot.power.toFixed(0)} %` : formatPower(snapshot.power)
  const running = snapshot.pumps.filter(Boolean).length
  return (
    <svg className="mimic" viewBox="0 0 1300 620">
      <title>Plant diagram</title>
      <path className="pipe hot" d="M330 230 H880" />
      <path className="pipe cold" d="M880 440 H330" />
      <path className="pipe hot" d="M560 230 V180" />
      <path className="pipe branch" d="M430 230 V440" />
      <path className="pipe steam" d="M955 140 V100 H1150" />
      <path className="pipe cold" d="M1150 560 H955 V480" />
      <text x={1160} y={105}>
        steam out
      </text>
      <text x={1160} y={565}>
        feedwater in
      </text>

      {link(
        "reactor",
        "Reactor",
        <>
          <rect className="body" x={100} y={180} width={230} height={320} rx={70} />
          <text className="name" x={215} y={225}>
            Reactor
          </text>
        </>,
      )}
      <Value x={108} y={270} width={214}>{`Power: ${power}`}</Value>
      <Value x={108} y={315} width={214}>{`Fuel: ${snapshot.fuel.toFixed(0)} °C`}</Value>
      <Value x={108} y={360} width={214}>{`Coolant average: ${snapshot.coolantAverage.toFixed(0)} °C`}</Value>
      {lamp("reactor", "Reactor", 305, 205)}

      {link(
        "primary",
        "Pressurizer",
        <>
          <rect className="body" x={515} y={30} width={90} height={160} rx={40} />
          <text className="name" x={560} y={20}>
            Pressurizer
          </text>
        </>,
      )}
      <Value x={620} y={60} width={235}>{`Primary pressure: ${snapshot.pressure.toFixed(0)} bar`}</Value>
      <Value x={620} y={100} width={235}>{`Level: ${snapshot.pressurizerLevel.toFixed(0)} %`}</Value>
      {lamp("pressurizer", "Pressurizer", 590, 50)}

      <Value x={345} y={140} width={160}>{`Hot leg: ${snapshot.hotLeg.toFixed(0)} °C`}</Value>
      <Value x={345} y={455} width={160}>{`Cold leg: ${snapshot.coldLeg.toFixed(0)} °C`}</Value>

      {link(
        "primary",
        "Residual heat removal",
        <>
          <rect className="body" x={370} y={290} width={180} height={90} rx={8} />
          <text className="name" x={460} y={315}>
            Residual heat
          </text>
          <text className="name" x={460} y={333}>
            removal
          </text>
        </>,
      )}
      <Value x={385} y={345} width={150}>
        {snapshot.residualHeatRemoval ? "In service" : "Out of service"}
      </Value>
      {lamp("residualHeatRemoval", "Residual heat removal", 535, 305)}

      {link(
        "primary",
        "Reactor coolant pumps",
        <>
          <rect className="body" x={600} y={405} width={200} height={70} rx={35} />
          {snapshot.pumps.map((on, pump) => (
            <circle
              key={pump}
              className={on ? "pump running" : "pump"}
              cx={635 + pump * 43}
              cy={440}
              r={18}
            />
          ))}
          <text className="name" x={700} y={498}>
            Reactor coolant pumps
          </text>
        </>,
      )}
      <Value x={595} y={510} width={215}>{`Pumps running: ${running} of ${snapshot.pumps.length}`}</Value>
      <Value x={595} y={545} width={215}>{`Coolant flow: ${snapshot.flow.toFixed(0)} %`}</Value>
      {lamp("pumps", "Reactor coolant pumps", 795, 410)}

      <rect className="body" x={880} y={140} width={150} height={340} rx={60} />
      <text className="name" x={955} y={190}>
        Steam
      </text>
      <text className="name" x={955} y={210}>
        generator
      </text>
      {lamp("steamGenerator", "Steam generator", 1005, 160)}
      <Value x={1060} y={200} width={220}>{`Steam pressure: ${snapshot.steamPressure.toFixed(1)} bar`}</Value>
      <Value x={1060} y={240} width={220}>{`Steam flow: ${snapshot.steamFlow.toFixed(0)} kg/s`}</Value>
    </svg>
  )
}

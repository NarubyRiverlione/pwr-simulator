/**
 * The plant overview: a diagram of the plant with live values. A part with a panel is a link to it, and every
 * part has a lamp for its alarms.
 */
import type { ReactNode } from "react"
import type { Snapshot } from "../engine/index.ts"
import { partCritical, partLamp } from "./alarmParts.ts"
import type { Part } from "./alarmParts.ts"
import { formatFixed, formatReactorPower } from "./format.ts"
import type { Page } from "./pages.ts"
import { deaeratorLevel, feedFlow, levelOf, usePlant } from "./prototype/model.ts"

// A value on its own LCD, with its name above if it has one; clicks pass through to the part underneath
export function Value(props: { x: number; y: number; width?: number; name?: string; children: string }) {
  const { x, y, width = 115, name, children } = props
  return (
    <g className="value" role="group" aria-label={name}>
      {name && (
        <text className="label" x={x} y={y - 5}>
          {name}
        </text>
      )}
      <rect className="screen" x={x} y={y} width={width} height={26} rx={3} stroke="url(#lcd-bezel)" />
      <rect x={x + 1.5} y={y + 1.5} width={width - 3} height={7} fill="url(#lcd-shade)" />
      <text className="readout" x={x + 8} y={y + 19}>
        {children}
      </text>
    </g>
  )
}

export function Overview({ snapshot }: { snapshot: Snapshot }) {
  const lamp = (part: Part, name: string, x: number, y: number) => {
    const state = partLamp(part, snapshot.alarms)
    const label = `${name} alarm: ${state}`
    const className = partCritical(part, snapshot.alarms)
      ? `part-lamp ${state} critical`
      : `part-lamp ${state}`
    return <circle role="img" aria-label={label} className={className} cx={x} cy={y} r={10} />
  }
  const link = (page: Page, name: string, shape: ReactNode) => (
    <a className="part" href={`#${page}`} aria-label={name}>
      {shape}
    </a>
  )
  const plant = usePlant(snapshot)
  // Green when open, as a running pump
  const steamValve = (name: string, y: number, open: boolean) =>
    link(
      "secondary",
      `${name}: ${open ? "open" : "shut"}`,
      <>
        <path
          className={open ? "body valve-open" : "body"}
          d={`M822 ${y - 13} L858 ${y + 13} V${y - 13} L822 ${y + 13} Z`}
        />
        <text className="valve-name" x={890} y={y + 5}>
          {name}
        </text>
      </>,
    )
  return (
    <svg className="mimic" viewBox="0 0 1440 580">
      {/* The bezel and shadow of the screens, as on the LCDs of the panels */}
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
      <title>Plant diagram</title>
      <path className="pipe hot" d="M245 230 H610" />
      <path className="pipe cold" d="M610 440 H245" />
      <path className="pipe hot" d="M475 230 V180" />
      {/* Drawn into the reactor; the real one returns to the cold legs */}
      <path className="pipe branch" d="M345 230 V95 H220 M130 140 V180" />
      {/* Epic 3, only to see whether it fits: the steam line runs on to the turbine, whose exhaust drops into the condenser */}
      <path className="pipe steam" d="M685 140 V100 H1080 M1162 150 V235" />
      <path className="shaft" d="M1245 100 H1285" />
      {/* The steam relief and safety valves branch off first, to the atmosphere; the bypass goes round the turbine */}
      <path className="pipe steam" d="M800 100 V20 H880 M800 60 H880" />
      <path className="pipe steam" d="M930 100 V285 H1080" />
      {/* The condensate drops into the hotwell, and the feedwater leaves from there */}
      <path className="pipe cold" d="M1162 340 V390" />
      <path className="pipe cold" d="M1092 430 H1040 M970 475 V543 H685 V480" />

      {link(
        "reactor",
        "Reactor",
        <>
          <rect className="body" x={15} y={180} width={230} height={320} rx={70} />
          <text className="name" x={130} y={225}>
            Reactor
          </text>
        </>,
      )}
      <Value x={72} y={262} name="Power">
        {formatReactorPower(snapshot.power)}
      </Value>
      <Value x={72} y={317} name="Fuel">
        {`${snapshot.fuel.toFixed(0)} °C`}
      </Value>
      <Value x={72} y={372} name="Coolant average">
        {`${snapshot.coolantAverage.toFixed(0)} °C`}
      </Value>
      <Value x={72} y={427} name="Margin to boiling">
        {`${formatFixed(snapshot.marginToBoiling, 0)} K`}
      </Value>
      {lamp("reactor", "Reactor", 220, 205)}

      {link(
        "primary",
        "Pressurizer",
        <>
          <rect className="body" x={430} y={30} width={90} height={160} rx={40} />
          <text className="name" x={475} y={20}>
            Pressurizer
          </text>
        </>,
      )}
      <Value x={535} y={55} name="Primary pressure">
        {`${snapshot.pressure.toFixed(0)} bar`}
      </Value>
      <Value x={535} y={110} name="Pressurizer level">
        {`${snapshot.pressurizerLevel.toFixed(0)} %`}
      </Value>
      {lamp("pressurizer", "Pressurizer", 505, 50)}

      <Value x={260} y={262} name="Hot leg">
        {`${snapshot.hotLeg.toFixed(0)} °C`}
      </Value>
      <Value x={260} y={472} name="Cold leg">
        {`${snapshot.coldLeg.toFixed(0)} °C`}
      </Value>

      {link(
        "primary",
        "Residual heat removal",
        <>
          <rect className="body" x={40} y={50} width={180} height={90} rx={8} />
          <text className="name" x={130} y={75}>
            Residual heat
          </text>
          <text className="name" x={130} y={93}>
            removal
          </text>
        </>,
      )}
      <Value x={45} y={104} width={170}>
        {snapshot.residualHeatRemoval ? "In service" : "Out of service"}
      </Value>
      {lamp("residualHeatRemoval", "Residual heat removal", 205, 65)}

      {link(
        "primary",
        "Reactor coolant pumps",
        <>
          <rect className="body" x={440} y={340} width={70} height={200} rx={35} />
          {snapshot.pumps.map((on, pump) => (
            <circle
              key={pump}
              className={on ? "pump running" : "pump"}
              cx={475}
              cy={375 + pump * 43}
              r={18}
            />
          ))}
          <text className="name" x={475} y={310}>
            Reactor
          </text>
          <text className="name" x={475} y={328}>
            coolant pumps
          </text>
        </>,
      )}
      <Value x={260} y={528} name="Coolant flow">
        {`${snapshot.flow.toFixed(0)} %`}
      </Value>
      {lamp("pumps", "Reactor coolant pumps", 507, 350)}

      {link(
        "secondary",
        "Steam generator",
        <>
          <rect className="body" x={610} y={140} width={150} height={340} rx={60} />
          <text className="name" x={685} y={190}>
            Steam
          </text>
          <text className="name" x={685} y={210}>
            generator
          </text>
        </>,
      )}
      {lamp("steamGenerator", "Steam generator", 735, 160)}
      <Value x={627} y={262} name="Level">{`${levelOf(plant).toFixed(1)} %`}</Value>
      <Value x={780} y={145} name="Steam pressure">{`${snapshot.steamPressure.toFixed(1)} bar`}</Value>
      <Value x={780} y={200} name="Steam flow">{`${snapshot.steamFlow.toFixed(0)} kg/s`}</Value>
      {steamValve("Steam relief valve", 20, snapshot.steamReliefValveOpening > 0)}
      {steamValve("Steam safety valve", 60, snapshot.steamSafetyValvesOpen > 0)}
      {link(
        "secondary",
        "Bypass valve",
        <>
          <path
            className={snapshot.bypassOpening > 0 ? "body valve-open" : "body"}
            d="M917 172 H943 L917 208 H943 Z"
          />
        </>,
      )}
      {lamp("bypass", "Bypass valve", 957, 168)}
      <Value x={952} y={205} name="Bypass valve">{`${snapshot.bypassOpening.toFixed(0)} %`}</Value>
      {link(
        "secondary",
        "Turbine valve",
        <>
          <path
            className={plant.turbine ? "body valve-open" : "body"}
            d="M1007 87 L1043 113 V87 L1007 113 Z"
          />
          <text className="valve-name middle" x={1025} y={136}>
            Turbine valve
          </text>
        </>,
      )}
      {link(
        "secondary",
        "Turbine",
        <>
          <path className="body" d="M1080 65 L1245 35 V165 L1080 135 Z" />
          <text className="name" x={1168} y={90}>
            Turbine
          </text>
        </>,
      )}
      <Value x={1110} y={102}>
        {plant.turbine ? "3000 rpm" : "0 rpm"}
      </Value>
      {link(
        "secondary",
        "Generator",
        <>
          <rect className="body" x={1285} y={62} width={140} height={76} rx={8} />
          <text className="name" x={1355} y={87}>
            Generator
          </text>
        </>,
      )}
      <Value x={1297} y={102}>
        {plant.turbine ? "1198 MW" : "0 MW"}
      </Value>
      {link(
        "condenser",
        "Condenser",
        <>
          <rect className="body" x={1080} y={230} width={165} height={110} rx={8} />
          <text className="name" x={1162} y={255}>
            Condenser
          </text>
        </>,
      )}
      <Value
        x={1097}
        y={298}
        name="Condenser pressure"
      >{`${snapshot.condenserPressure.toFixed(0)} mbar`}</Value>
      {lamp("condenser", "Condenser", 1227, 248)}
      {link(
        "condenser",
        "Hotwell",
        <>
          <rect className="body" x={1092} y={385} width={140} height={90} rx={8} />
          <text className="name" x={1162} y={408}>
            Hotwell
          </text>
        </>,
      )}
      {lamp("hotwell", "Hotwell", 1215, 402)}
      <Value x={1105} y={437} name="Level">{`${snapshot.hotwellLevel.toFixed(1)} %`}</Value>
      {link(
        "condenser",
        "Deaerator",
        <>
          <rect className="body" x={900} y={385} width={140} height={90} rx={30} />
          <text className="name" x={970} y={408}>
            Deaerator
          </text>
        </>,
      )}
      <Value x={912} y={437} name="Level">{`${deaeratorLevel(plant).toFixed(1)} %`}</Value>
      {/* The two feed pumps, and the smaller start-up feed pump */}
      {link(
        "feedwater",
        "Feed pumps",
        <>
          <rect className="body" x={750} y={508} width={150} height={70} rx={35} />
          {plant.feed.map((on, pump) => (
            <circle
              key={pump}
              className={on ? "pump running" : "pump"}
              cx={785 + pump * 43}
              cy={543}
              r={18}
            />
          ))}
          <circle className={plant.startUp ? "pump running" : "pump"} cx={867} cy={543} r={12} />
          <text className="name" x={825} y={499}>
            Feed pumps
          </text>
        </>,
      )}
      <Value x={768} y={440} name="Feedwater flow">{`${feedFlow(plant).toFixed(0)} kg/s`}</Value>
    </svg>
  )
}

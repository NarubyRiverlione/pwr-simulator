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
function Value(props: { x: number; y: number; width?: number; name?: string; children: string }) {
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
          d={`M952 ${y - 13} L988 ${y + 13} V${y - 13} L952 ${y + 13} Z`}
        />
        <text className="valve-name" x={1020} y={y + 5}>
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
      <path className="pipe hot" d="M330 230 H740" />
      <path className="pipe cold" d="M740 440 H330" />
      <path className="pipe hot" d="M560 230 V180" />
      {/* Drawn into the reactor; the real one returns to the cold legs */}
      <path className="pipe branch" d="M430 230 V95 H305 M215 140 V180" />
      <path className="pipe steam" d="M815 140 V100 H1265" />
      {/* The steam relief and safety valves branch off before the bypass valve, to the atmosphere */}
      <path className="pipe steam" d="M930 100 V20 H1010 M930 60 H1010" />
      {/* Epic 3, only to see whether it fits: live steam down to the turbine, its exhaust to the condenser */}
      <path className="pipe steam" d="M1080 100 V262 M1200 277 H1305 V185" />
      <path className="shaft" d="M1035 277 H1060" />
      {/* The condensate drops into the hotwell, and the feedwater leaves from there */}
      <path className="pipe cold" d="M1347 185 V390" />
      <path className="pipe cold" d="M1290 425 H1200 M1130 475 V543 H815 V480" />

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
      <Value x={157} y={262} name="Power">
        {formatReactorPower(snapshot.power)}
      </Value>
      <Value x={157} y={317} name="Fuel">
        {`${snapshot.fuel.toFixed(0)} °C`}
      </Value>
      <Value x={157} y={372} name="Coolant average">
        {`${snapshot.coolantAverage.toFixed(0)} °C`}
      </Value>
      <Value x={157} y={427} name="Margin to boiling">
        {`${formatFixed(snapshot.marginToBoiling, 0)} K`}
      </Value>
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
      <Value x={620} y={55} name="Primary pressure">
        {`${snapshot.pressure.toFixed(0)} bar`}
      </Value>
      <Value x={620} y={110} name="Pressurizer level">
        {`${snapshot.pressurizerLevel.toFixed(0)} %`}
      </Value>
      {lamp("pressurizer", "Pressurizer", 590, 50)}

      <Value x={345} y={262} name="Hot leg">
        {`${snapshot.hotLeg.toFixed(0)} °C`}
      </Value>
      <Value x={345} y={472} name="Cold leg">
        {`${snapshot.coldLeg.toFixed(0)} °C`}
      </Value>

      {link(
        "primary",
        "Residual heat removal",
        <>
          <rect className="body" x={125} y={50} width={180} height={90} rx={8} />
          <text className="name" x={215} y={75}>
            Residual heat
          </text>
          <text className="name" x={215} y={93}>
            removal
          </text>
        </>,
      )}
      <Value x={130} y={104} width={170}>
        {snapshot.residualHeatRemoval ? "In service" : "Out of service"}
      </Value>
      {lamp("residualHeatRemoval", "Residual heat removal", 290, 65)}

      {link(
        "primary",
        "Reactor coolant pumps",
        <>
          <rect className="body" x={525} y={340} width={70} height={200} rx={35} />
          {snapshot.pumps.map((on, pump) => (
            <circle
              key={pump}
              className={on ? "pump running" : "pump"}
              cx={560}
              cy={375 + pump * 43}
              r={18}
            />
          ))}
          <text className="name" x={560} y={310}>
            Reactor
          </text>
          <text className="name" x={560} y={328}>
            coolant pumps
          </text>
        </>,
      )}
      <Value x={345} y={528} name="Coolant flow">
        {`${snapshot.flow.toFixed(0)} %`}
      </Value>
      {lamp("pumps", "Reactor coolant pumps", 592, 350)}

      {link(
        "secondary",
        "Steam generator",
        <>
          <rect className="body" x={740} y={140} width={150} height={340} rx={60} />
          <text className="name" x={815} y={190}>
            Steam
          </text>
          <text className="name" x={815} y={210}>
            generator
          </text>
        </>,
      )}
      {lamp("steamGenerator", "Steam generator", 865, 160)}
      <Value x={757} y={262} name="Level">
        {`${levelOf(plant).toFixed(1)} %`}
      </Value>
      {link(
        "secondary",
        "Turbine valve",
        <>
          <path
            className={plant.turbine ? "body valve-open" : "body"}
            d="M1067 172 H1093 L1067 208 H1093 Z"
          />
          <text className="valve-name" x={1102} y={195}>
            Turbine valve
          </text>
        </>,
      )}
      {link(
        "secondary",
        "Turbine",
        <>
          <path className="body" d="M1060 257 L1200 227 V327 L1060 297 Z" />
          <text className="name" x={1135} y={282}>
            Turbine
          </text>
        </>,
      )}
      <Value x={1078} y={348} name="Turbine speed">
        {plant.turbine ? "3000 rpm" : "0 rpm"}
      </Value>
      {link(
        "secondary",
        "Generator",
        <>
          <rect className="body" x={905} y={240} width={130} height={74} rx={8} />
          <text className="name" x={970} y={262}>
            Generator
          </text>
        </>,
      )}
      <Value x={912} y={275}>
        {plant.turbine ? "1198 MW" : "0 MW"}
      </Value>
      {/* The two feed pumps, and the smaller start-up feed pump */}
      {link(
        "feedwater",
        "Feed pumps",
        <>
          <rect className="body" x={895} y={508} width={150} height={70} rx={35} />
          {plant.feed.map((on, pump) => (
            <circle
              key={pump}
              className={on ? "pump running" : "pump"}
              cx={930 + pump * 43}
              cy={543}
              r={18}
            />
          ))}
          <circle className={plant.startUp ? "pump running" : "pump"} cx={1012} cy={543} r={12} />
          <text className="name" x={970} y={499}>
            Feed pumps
          </text>
        </>,
      )}
      <Value x={912} y={440} name="Feedwater flow">
        {`${feedFlow(plant).toFixed(0)} kg/s`}
      </Value>
      {link(
        "condenser",
        "Deaerator",
        <>
          <rect className="body" x={1060} y={385} width={140} height={90} rx={30} />
          <text className="name" x={1130} y={408}>
            Deaerator
          </text>
        </>,
      )}
      <Value x={1072} y={437} name="Level">
        {`${deaeratorLevel(plant).toFixed(1)} %`}
      </Value>
      <Value x={910} y={145} name="Steam pressure">
        {`${snapshot.steamPressure.toFixed(1)} bar`}
      </Value>
      <Value x={910} y={200} name="Steam flow">
        {`${snapshot.steamFlow.toFixed(0)} kg/s`}
      </Value>
      {steamValve("Steam relief valve", 20, snapshot.steamReliefValveOpening > 0)}
      {steamValve("Steam safety valve", 60, snapshot.steamSafetyValvesOpen > 0)}
      {link(
        "secondary",
        "Bypass valve",
        <path
          className={snapshot.bypassOpening > 0 ? "body valve-open" : "body"}
          d="M1187 87 L1223 113 V87 L1187 113 Z"
        />,
      )}
      {lamp("bypass", "Bypass valve", 1230, 78)}
      <Value x={1145} y={145} name="Bypass valve">
        {`${snapshot.bypassOpening.toFixed(0)} %`}
      </Value>
      {link(
        "condenser",
        "Condenser",
        <>
          <rect className="body" x={1265} y={55} width={165} height={130} rx={8} />
          <text className="name" x={1347} y={85}>
            Condenser
          </text>
        </>,
      )}
      <Value x={1281} y={130} name="Condenser pressure">
        {`${snapshot.condenserPressure.toFixed(0)} mbar`}
      </Value>
      {lamp("condenser", "Condenser", 1410, 75)}
      {link(
        "condenser",
        "Hotwell",
        <>
          <rect className="body" x={1290} y={390} width={115} height={70} rx={8} />
          <text className="name" x={1347} y={430}>
            Hotwell
          </text>
        </>,
      )}
      {lamp("hotwell", "Hotwell", 1390, 405)}
      <Value x={1290} y={490} name="Hotwell level">
        {`${snapshot.hotwellLevel.toFixed(1)} %`}
      </Value>
    </svg>
  )
}

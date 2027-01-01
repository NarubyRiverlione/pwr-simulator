/**
 * The shapes of the components on the secondary overview: vessels with water that stands at the real level, heaters,
 * turbines, the generator with its breaker, the grid, and the valves that vent to the atmosphere. Sizes are in the
 * units of the diagram.
 */
import { useId } from "react"
import type { ReactNode } from "react"
import { Steam, Valve } from "./overviewParts.tsx"

type Place = { x: number; y: number; width: number; height: number }

type VesselProps = { outline: string; water?: number; children?: ReactNode }

// An outline with what is inside it, filled with water from the height given
export function Vessel({ outline, water, children }: VesselProps) {
  const id = useId()
  return (
    <>
      <path className="body" d={outline} />
      <clipPath id={id}>
        <path d={outline} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        {water !== undefined && (
          <>
            <rect className="water" x={0} y={water} width={1440} height={640} />
            <path className="water-surface" d={`M0 ${water} H1440`} />
          </>
        )}
        {children}
      </g>
      {/* Again, over the water */}
      <path className="body outline" d={outline} />
    </>
  )
}

// The steam dome, the narrower part with the tubes, and the channel head for the primary water below them. The level is
// measured above the tubes, so they stay under water
const STEAM_GENERATOR =
  "M20 342 V212 C20 176 50 162 95 162 C140 162 170 176 170 212 V342 L149 376 V506 C149 530 125 538 95 538 C65 538 41 530 41 506 V376 Z"
const TUBES = [34, 24, 14]

export function SteamGenerators({ water }: { water: number }) {
  return (
    <Vessel outline={STEAM_GENERATOR} water={water}>
      {TUBES.map((side) => {
        const top = 420 - side
        return (
          <g key={side}>
            <path className="tube hot" d={`M${95 - side} 498 V${top + 22} Q${95 - side} ${top} 95 ${top}`} />
            <path className="tube cold" d={`M${95 + side} 498 V${top + 22} Q${95 + side} ${top} 95 ${top}`} />
          </g>
        )
      })}
      <path className="detail" d="M20 498 H170 M95 498 V538" />
    </Vessel>
  )
}

// A lying tank, with the dome in which the steam meets the condensate
export function DeaeratorTank({ water }: { water: number }) {
  return (
    <Vessel
      outline="M573 430 H588 V408 Q588 394 604 394 H636 Q652 394 652 408 V430 H667 A38 38 0 0 1 667 506 H573 A38 38 0 0 1 573 430 Z"
      water={water}
    >
      <path className="detail" d="M596 412 H636 M604 422 H644" />
    </Vessel>
  )
}

// A shell with a coil from end to end
export function Heater({ x, y, width, height }: Place) {
  const right = x + width
  const middle = y + height / 2
  const step = (width - 24) / 6
  const coil = [1, -1, 1, -1, 1].map((way) => `l${step} ${way * 26}`).join(" ")
  return (
    <Vessel
      outline={`M${x + 14} ${y} H${right - 14} Q${right} ${y} ${right} ${middle} Q${right} ${y + height} ${right - 14} ${y + height} H${x + 14} Q${x} ${y + height} ${x} ${middle} Q${x} ${y} ${x + 14} ${y} Z`}
    >
      <path
        className="detail"
        d={`M${x} ${middle} h12 l${step / 2} -13 ${coil} l${step / 2} -13 H${right}`}
      />
    </Vessel>
  )
}

// Wider towards the outlet, with its blades and the shaft
export function HighPressureTurbine() {
  return (
    <Vessel outline="M760 88 L850 66 V154 L760 132 Z">
      <path
        className="detail"
        d="M773 90 V130 M787 86 V134 M800 83 V137 M814 80 V140 M827 77 V143 M841 73 V147"
      />
      <path className="pipe shaft" d="M760 110 H850" />
    </Vessel>
  )
}

// The steam comes in at both ends here and leaves in the middle
export function LowPressureTurbine() {
  return (
    <Vessel outline="M1000 64 L1065 94 L1130 64 V156 L1065 126 L1000 156 Z">
      <path
        className="detail"
        d="M1013 75 V145 M1026 81 V139 M1039 87 V133 M1052 93 V127 M1078 93 V127 M1091 87 V133 M1104 81 V139 M1117 75 V145"
      />
      <path className="pipe shaft" d="M1000 110 H1130" />
    </Vessel>
  )
}

export function GeneratorCasing({ x, y, width, height }: Place) {
  const bottom = y + height
  return (
    <>
      <path
        className="body"
        d={`M${x + 12} ${bottom} h22 v9 h-22 Z M${x + width - 34} ${bottom} h22 v9 h-22 Z`}
      />
      <rect className="body" x={x} y={y} width={width} height={height} rx={12} />
      <path
        className="detail"
        d={`M${x + 10} ${y + 3} V${bottom - 3} M${x + width - 10} ${y + 3} V${bottom - 3}`}
      />
    </>
  )
}

// The switch of a one-line diagram in the line to the grid: its blade is down when closed and lifted when open
export function Breaker({ from, to, y, closed }: { from: number; to: number; y: number; closed: boolean }) {
  const contacts = [from + 22, to - 22] as const
  const [left, right] = contacts
  return (
    <g className={closed ? "breaker closed" : "breaker"}>
      <rect className="hit" x={from} y={y - 30} width={to - from} height={58} />
      <path className="line" d={`M${from} ${y} H${left} M${right} ${y} H${to}`} />
      <path
        className="blade"
        d={closed ? `M${left} ${y} H${right}` : `M${left} ${y} L${right - 6} ${y - 24}`}
      />
      {contacts.map((x) => (
        <circle key={x} className="body" cx={x} cy={y} r={6.5} />
      ))}
    </g>
  )
}

// A pylon, for the grid
export function Pylon() {
  return (
    <path
      className="pylon"
      d="M1380 150 L1390 80 H1398 L1408 150 M1372 96 H1416 M1377 108 H1411 M1383 130 L1401 108 M1405 130 L1387 108 M1383 130 H1405 M1380 150 L1405 130 M1408 150 L1383 130"
    />
  )
}

type VentProps = { x: number; from: number; name: [string, string]; open: boolean }

// A valve that blows off to the atmosphere: straight up from the steam line, with a plume while it is open
export function Vent({ x, from, name, open }: VentProps) {
  return (
    <>
      <rect className="hit" x={x - 16} y={0} width={130} height={from - 10} />
      <Steam d={`M${x} ${from} V26`} />
      <path className="vent-mouth" d={`M${x - 7} 27 L${x - 12} 18 M${x + 7} 27 L${x + 12} 18`} />
      {open && (
        <path
          className="plume"
          d={[-8, 0, 8].map((side) => `M${x + side} 20 q-5 -5 0 -10 t0 -10`).join(" ")}
        />
      )}
      <Valve x={x} y={62} open={open} upright />
      {name.map((line, index) => (
        <text key={line} className="name start" x={x + 22} y={59 + index * 16}>
          {line}
        </text>
      ))}
    </>
  )
}

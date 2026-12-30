/**
 * The plant diagram (#123, ADR 0015): the complete plant without readings, on the landing page and in chapter 3 of the
 * plant guide. One primary loop stands for the four, pumps are drawn once with their number, the pipes have the colour
 * of what flows in them and what is not built yet is greyed out. It takes no snapshot of the plant.
 *
 * Every component with a heading in chapter 3, and the reactor, can be chosen: it gives the name of its text in the
 * guide. What has no heading of its own is drawn as such, with "Unheaded".
 */
import { createContext, useContext } from "react"
import type { KeyboardEvent, ReactNode } from "react"
import { guideId } from "./guide.ts"
import { Name, Pump, Valve } from "./overviewParts.tsx"
import "./board.css"

type Choosing = { onOpen: (id: string) => void; marked: string | undefined }

const Chosen = createContext<Choosing>({ onOpen: () => undefined, marked: undefined })

// The names are larger than those of the overviews, and so further apart
const LINE = 19

function Label(props: { x: number; y: number; lines: string[]; className?: string }) {
  return <Name {...props} gap={LINE} />
}

// A component of the guide: all of it is clicked. "guide" is the name of its text, taken from its heading
function Part({
  name,
  guide = guideId(name),
  children,
}: {
  name: string
  guide?: string
  children: ReactNode
}) {
  const { onOpen, marked } = useContext(Chosen)
  const current = marked === guide
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    onOpen(guide)
  }
  return (
    <g
      className={current ? "part marked" : "part"}
      role="button"
      tabIndex={0}
      aria-label={name}
      aria-current={current || undefined}
      data-guide={guide}
      onClick={() => onOpen(guide)}
      onKeyDown={onKeyDown}
    >
      {children}
    </g>
  )
}

// What the guide tells of under another heading, and so has nothing to choose
type Unheading = "Main steam isolation valves" | "Deaerator valve" | "Makeup" | "Reject"

function Unheaded({ name, children }: { name: Unheading; children: ReactNode }) {
  return <g data-unheaded={name}>{children}</g>
}

const Flow = ({ of, d }: { of: string; d: string }) => <path className={`flow ${of}`} d={d} />

const TURNS = { right: 0, down: 90, left: 180, up: 270 }

// Which way a pipe flows
function Arrow({ x, y, to }: { x: number; y: number; to: keyof typeof TURNS }) {
  return (
    <path className="arrow" transform={`translate(${x} ${y}) rotate(${TURNS[to]})`} d="M-4 -5 L3 0 L-4 5" />
  )
}

// What the turbine still lacks, greyed out: the separator and reheater beside the steam between the turbines, and the
// generator with the grid
function NotInstalled() {
  return (
    <g className="absent" role="group" aria-label="Not installed yet">
      <path className="pipe absent" d="M1080 120 V150 M1140 120 V150" />
      <rect className="body" x={1032} y={142} width={140} height={46} rx={8} />
      <Label x={1072} y={208} lines={["Separator and reheater,", "not installed yet"]} />
      <rect className="frame" x={1236} y={28} width={198} height={134} rx={10} />
      <path className="pipe absent" d="M1220 70 H1248 M1360 70 H1385" />
      <rect className="body" x={1248} y={42} width={112} height={56} rx={24} />
      <Label x={1304} y={76} lines={["Generator"]} />
      <path className="body" d="M1385 52 L1412 70 L1385 88 Z" />
      <Label x={1398} y={112} lines={["Grid"]} />
      <text className="notyet" x={1424} y={148}>
        Not installed yet
      </text>
    </g>
  )
}

// The turbine valve and both turbines, which have one text in the guide
function TurbineSide() {
  return (
    <Part name="Turbine">
      <path className="shaft" d="M1085 58 H1160" />
      <Valve x={920} y={70} open={false} />
      <Label x={920} y={104} lines={["Turbine", "valve"]} />
      <path className="body" d="M1015 58 L1095 42 V98 L1015 82 Z" />
      <Label x={1055} y={16} lines={["High pressure", "turbine"]} />
      <path className="body" d="M1150 60 L1185 51 L1220 42 V98 L1185 89 L1150 80 Z" />
      <Label x={1192} y={16} lines={["Low pressure", "turbine"]} />
    </Part>
  )
}

// Under the parts, so that a part hides the end of its pipe
function Pipes() {
  return (
    <>
      {/* Primary water */}
      <Flow of="hot" d="M140 372 H332 M230 372 V290" />
      <Flow of="cold" d="M332 486 H140 M50 500 V545 M120 500 V545" />
      {/* Steam: the relief and safety valves branch off to the air before the isolation valves, the bypass after them */}
      <Flow of="steam" d="M390 160 V70 H1020" />
      <Flow of="steam" d="M556 70 V5 M606 70 V5" />
      <Flow of="steam" d="M800 70 V290 H992" />
      {/* Through the high and the low pressure turbine to the condenser */}
      <Flow of="steam" d="M1060 85 V120 H1162 V75 M1190 90 V250" />
      {/* Condensate and feedwater, and the water of the storage tank */}
      <Flow of="feed" d="M1140 400 V412" />
      <Flow of="feed" d="M1090 430 H450" />
      <Flow of="feed" d="M1198 433 H1350 V505" />
      <Flow of="feed" d="M1295 505 V464 H1198" />
      <Flow of="feed" d="M1255 560 H490 V510 H450" />
      {/* Cooling water from the sea and back to it */}
      <Flow of="sea" d="M1430 318 H1198" />
      <Flow of="sea" d="M1198 386 H1430" />
      {/* The air that the vacuum pumps take out */}
      <path className="air" d="M1202 270 H1400" />
      <path className="airhead" d="M1395 263 L1405 270 L1395 277" />

      <Arrow x={290} y={372} to="right" />
      <Arrow x={160} y={486} to="left" />
      <Arrow x={470} y={70} to="right" />
      <Arrow x={800} y={175} to="down" />
      <Arrow x={860} y={70} to="right" />
      <Arrow x={1110} y={120} to="right" />
      <Arrow x={1190} y={175} to="down" />
      <Arrow x={556} y={11} to="up" />
      <Arrow x={606} y={11} to="up" />
      <Arrow x={965} y={430} to="left" />
      <Arrow x={484} y={430} to="left" />
      <Arrow x={1325} y={433} to="right" />
      <Arrow x={1222} y={464} to="left" />
      <Arrow x={600} y={560} to="left" />
      <Arrow x={1400} y={318} to="left" />
      <Arrow x={1400} y={386} to="right" />
      <text className="note" x={1415} y={412}>
        Sea
      </text>
      <text className="note" x={1415} y={296}>
        Air
      </text>
    </>
  )
}

// The reactor, its pressurizer and residual heat removal, and the one loop with three more behind it
function PrimaryLoop() {
  return (
    <>
      <g className="ghost">
        {[24, 16, 8].map((shift) => (
          <g key={shift}>
            <rect x={330 + shift} y={160 - shift} width={120} height={385} rx={55} />
            <circle cx={243 + shift} cy={486 - shift} r={26} />
          </g>
        ))}
      </g>
      <Label x={240} y={413} lines={["1 of 4", "primary loops"]} className="name loop" />

      <Part name="Reactor" guide="the-reactor">
        <rect className="body" x={20} y={335} width={130} height={175} rx={48} />
        <Label x={85} y={384} lines={["Reactor"]} />
        <path className="detail" d="M55 405 V480 M75 405 V480 M95 405 V480 M115 405 V480 M45 480 H125" />
      </Part>
      <Part name="Pressurizer">
        <rect className="body" x={165} y={140} width={130} height={158} rx={44} />
        <path
          className="water"
          d="M168 240 H292 V254 C292 278 275 295 251 295 H209 C185 295 168 278 168 254 Z"
        />
        <Label x={230} y={185} lines={["Pressurizer"]} />
        <path className="detail" d="M200 280 l10 -14 l10 14 l10 -14 l10 14 l10 -14 l10 14" />
      </Part>
      <Part name="Residual heat removal">
        <rect className="body" x={2} y={540} width={164} height={66} rx={8} />
        <Label x={84} y={567} lines={["Residual heat", "removal"]} />
      </Part>
      <Part name="Steam generators">
        <rect className="body" x={330} y={160} width={120} height={385} rx={55} />
        <Label x={390} y={205} lines={["Steam", "generator"]} />
        {/* Its tubes: only heat goes through their walls */}
        <path className="tube hot" d="M332 372 H363 V292 C363 272 374 262 390 262" />
        <path className="tube cold" d="M390 262 C406 262 417 272 417 292 V486 H332" />
      </Part>
      <Part name="Reactor coolant pumps">
        <Pump x={243} y={486} r={26} running={false} to="left" />
        <Label x={243} y={531} lines={["Reactor coolant", "pump"]} />
      </Part>
    </>
  )
}

function SteamValves() {
  return (
    <>
      <Part name="Steam relief valves">
        <Valve x={556} y={41} open={false} upright />
        <Label x={536} y={46} lines={["Steam relief valves"]} className="name end" />
      </Part>
      <Part name="Steam safety valves">
        <Valve x={606} y={41} open={false} upright />
        <Label x={626} y={46} lines={["Steam safety valves"]} className="name start" />
      </Part>
      <Unheaded name="Main steam isolation valves">
        <Valve x={700} y={70} open={false} />
        <Label x={700} y={105} lines={["Isolation valves"]} />
      </Unheaded>
      <Part name="Bypass valve">
        <Valve x={800} y={262} open={false} upright />
        <Label x={862} y={258} lines={["Bypass", "valve"]} />
      </Part>
    </>
  )
}

// The condenser with its pumps and hotwell, and the storage tank with makeup and reject
function CondenserSide() {
  return (
    <>
      <Part name="Condenser">
        <rect className="body" x={992} y={245} width={206} height={155} rx={10} />
        <Label x={1095} y={270} lines={["Condenser"]} />
        <path className="tube sea" d="M1198 318 H1027 C1000 318 1000 386 1027 386 H1198" />
      </Part>
      <Part name="Vacuum pumps">
        <Pump x={1320} y={270} r={19} running={false} to="right" />
        <Label x={1320} y={246} lines={["Vacuum pumps ×3"]} />
      </Part>
      <Part name="Cooling water pumps">
        <Pump x={1320} y={318} r={19} running={false} to="left" />
        <Label x={1320} y={353} lines={["Cooling water", "pumps ×4"]} />
      </Part>
      <Part name="Hotwell">
        <rect className="body" x={1090} y={412} width={108} height={66} rx={8} />
        <Label x={1144} y={450} lines={["Hotwell"]} />
      </Part>
      <Part name="Condensate storage tank">
        <rect className="body" x={1255} y={505} width={145} height={101} rx={8} />
        <Label x={1327} y={537} lines={["Condensate", "storage", "tank"]} />
      </Part>
      <Unheaded name="Reject">
        <Valve x={1244} y={433} open={false} />
        <Label x={1244} y={414} lines={["Reject"]} />
      </Unheaded>
      <Unheaded name="Makeup">
        <Valve x={1244} y={464} open={false} />
        <Label x={1244} y={496} lines={["Makeup"]} />
      </Unheaded>
    </>
  )
}

// From the hotwell to the steam generators, and the start-up feed pump on a line of its own
function FeedwaterSide() {
  return (
    <>
      <Part name="Condensate pumps">
        <Pump x={1013} y={430} r={19} running={false} to="left" />
        <Label x={1013} y={468} lines={["Condensate", "pumps ×3"]} />
      </Part>
      <Unheaded name="Deaerator valve">
        <Valve x={937} y={430} open={false} />
        <Label x={937} y={385} lines={["Deaerator", "valve"]} />
      </Unheaded>
      <Part name="Deaerator">
        <rect className="body" x={756} y={384} width={126} height={94} rx={44} />
        <path className="water" d="M758 437 H880 C876 460 861 475 840 475 H798 C777 475 762 460 758 437 Z" />
        <Label x={819} y={422} lines={["Deaerator"]} />
      </Part>
      <Part name="Feed pumps">
        <Pump x={701} y={430} r={19} running={false} to="left" />
        <Label x={701} y={468} lines={["Feed", "pumps ×2"]} />
      </Part>
      <Part name="High pressure heater">
        <rect className="body" x={598} y={406} width={76} height={48} rx={8} />
        <path className="detail" d="M608 430 l9 -12 l12 24 l12 -24 l12 24 l11 -12" />
        <Label x={636} y={375} lines={["High pressure", "heater"]} />
      </Part>
      <Part name="Feedwater valve">
        <Valve x={545} y={430} open={false} />
        <Label x={545} y={468} lines={["Feedwater", "valve"]} />
      </Part>
      <Part name="Start-up feed pump">
        <Pump x={860} y={560} r={19} running={false} to="left" />
        <Label x={860} y={598} lines={["Start-up feed pump"]} />
      </Part>
    </>
  )
}

const LEGEND = [
  ["hot", "Primary water, hot"],
  ["cold", "Primary water, cold"],
  ["steam", "Steam"],
  ["feed", "Feedwater and condensate"],
  ["sea", "Cooling water"],
] as const

function Legend() {
  return (
    <g className="legend">
      <rect className="key" x={478} y={118} width={300} height={162} rx={8} />
      {LEGEND.map(([of, text], index) => (
        <g key={of}>
          <Flow of={of} d={`M492 ${141 + index * 29} h34`} />
          <text x={536} y={147 + index * 29}>
            {text}
          </text>
        </g>
      ))}
    </g>
  )
}

type Props = { onOpen: (id: string) => void; marked?: string | undefined }

export function PlantDiagram({ onOpen, marked }: Props) {
  return (
    <Chosen value={{ onOpen, marked }}>
      <svg className="mimic plant" viewBox="0 -14 1440 626" role="group" aria-label="Plant diagram">
        <NotInstalled />
        <Pipes />
        <PrimaryLoop />
        <SteamValves />
        <TurbineSide />
        <CondenserSide />
        <FeedwaterSide />
        <Legend />
      </svg>
    </Chosen>
  )
}

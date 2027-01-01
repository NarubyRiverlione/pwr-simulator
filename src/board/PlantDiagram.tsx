/**
 * The plant diagram (#123, ADR 0015): the complete plant without readings, on the landing page and in chapter 3 of the
 * plant guide. One primary loop stands for the four, pumps are drawn once with their number, the pipes have the colour
 * of what flows in them. It is an overview at a high level: one turbine, and of the valves only makeup and reject. The
 * extraction lines from the turbine to the heaters and the deaerator are dashed; the drains are left out. The support
 * systems of the turbine stand small around it: gland steam at its inlet, the turning gear on the shaft, and one oil line
 * from the two oil pumps to the bearings. It takes no snapshot of the plant.
 *
 * What can be chosen gives the name of its text in chapter 3, or that of the reactor in chapter 2. Makeup and reject
 * have their text under the hotwell, and the bypass pipe under the bypass valve.
 */
import { createContext, useContext } from "react"
import type { KeyboardEvent, ReactNode } from "react"
import { guideId } from "./guide.ts"
import { Flow, Name, Pump, Steam, Valve } from "./overviewParts.tsx"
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

const TURNS = { right: 0, down: 90, left: 180, up: 270 }

// Which way a pipe flows; dark on the light of steam
function Arrow({ x, y, to, dark }: { x: number; y: number; to: keyof typeof TURNS; dark?: boolean }) {
  return (
    <path
      className={dark ? "arrow dark" : "arrow"}
      transform={`translate(${x} ${y}) rotate(${TURNS[to]})`}
      d="M-4 -5 L3 0 L-4 5"
    />
  )
}

// The generator on the shaft of the turbine, and the grid it feeds, which has no heading of its own
function GeneratorSide() {
  return (
    <Part name="Generator">
      <path className="shaft" d="M1180 70 H1236 M1368 70 H1385" />
      <rect className="body" x={1236} y={42} width={132} height={56} rx={24} />
      <Label x={1302} y={76} lines={["Generator"]} />
      <path className="body" d="M1385 52 L1412 70 L1385 88 Z" />
      <Label x={1398} y={112} lines={["Grid"]} />
    </Part>
  )
}

function TurbineSide() {
  return (
    <Part name="Turbine">
      <path className="body" d="M1040 52 L1180 34 V106 L1040 88 Z" />
      <Label x={1112} y={76} lines={["Turbine"]} />
    </Part>
  )
}

// A wheel with eight square teeth, from the line that two neighbours share
const TEETH = Array.from({ length: 8 }, (_, tooth) =>
  [
    [-11, 10],
    [-11, 15],
    [11, 15],
    [11, 10],
  ]
    .map(([turn = 0, radius = 0]) => {
      const angle = ((tooth * 45 + turn) * Math.PI) / 180
      return `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`
    })
    .join(" L"),
).join(" L")

// From the main steam to both ends of the turbine, where its rotor comes out; the turbine hides the ends of the pipe
function GlandSteam() {
  return (
    <>
      <Part name="Gland steam">
        {/* Wider than the pipe, to be hit */}
        <path className="hit gland-hit" d="M1014 54 V14 H1160 V30" />
        <g className="gland">
          <Steam d="M1014 70 V14 H1160 V46 M1056 14 V60" />
        </g>
        <Label x={948} y={38} lines={["Gland steam"]} />
      </Part>
      {/* As at the bypass: no edge across the steam line */}
      <Flow of="steam" d="M1000 70 H1028" />
    </>
  )
}

// The turning gear on the shaft, so after it, and the two oil pumps
function TurbineSupport() {
  return (
    <>
      <Part name="Turning gear">
        <rect className="hit" x={1196} y={50} width={38} height={40} />
        <path className="body" transform="translate(1215 70)" d={`M${TEETH} Z`} />
        <Label x={1228} y={28} lines={["Turning gear"]} />
      </Part>
      <Part name="Lube oil pump">
        <Pump x={1262} y={150} r={19} running={false} to="left" />
        <Label x={1352} y={156} lines={["Lube oil pump"]} />
      </Part>
      <Part name="Jacking oil pump">
        <Pump x={1262} y={203} r={19} running={false} to="left" />
        <Label x={1364} y={209} lines={["Jacking oil pump"]} />
      </Part>
    </>
  )
}

// Past the turbine. Its end in the steam line is covered again, so that no edge runs across that line
function Bypass() {
  return (
    <>
      <Part name="Bypass" guide="bypass-valve">
        {/* Wider than the pipe, to be hit */}
        <path className="hit pipe-hit" d="M800 90 V290 H984" />
        <Steam d="M800 70 V290 H992" />
        <Arrow x={800} y={175} to="down" dark />
        <Label x={850} y={268} lines={["Bypass"]} />
      </Part>
      <Flow of="steam" d="M786 70 H814" />
    </>
  )
}

// The turbine's steam past its sections: through the separator and the reheater, which takes main steam
function ReheatSide() {
  return (
    <>
      <Steam d="M1060 90 V122 H915 V150" />
      <Steam d="M970 175 H1006" />
      <Steam d="M1122 175 H1134 V98" />
      <Steam d="M840 70 V222 H1055 V200" />
      {/* As at the bypass: no edge across the steam line */}
      <Flow of="steam" d="M826 70 H854" />
      <Arrow x={985} y={122} to="left" dark />
      <Arrow x={950} y={222} to="right" dark />
      <Part name="Moisture separator">
        <rect className="body" x={848} y={148} width={124} height={58} rx={8} />
        <Label x={908} y={177} lines={["Moisture", "separator"]} />
      </Part>
      <Part name="Reheater">
        <rect className="body" x={1004} y={148} width={116} height={58} rx={8} />
        <Label x={1062} y={183} lines={["Reheater"]} />
      </Part>
    </>
  )
}

// Under the parts, so that a part hides the end of its pipe
function Pipes() {
  return (
    <>
      {/* Primary water */}
      <Flow of="hot" d="M140 372 H332 M230 372 V290" />
      <Flow of="cold" d="M332 486 H140 M50 500 V545 M120 500 V545" />
      {/* Steam: to the turbine, and from it to the condenser */}
      <Steam d="M390 160 V70 H1045" />
      <Steam d="M1165 98 V246" />
      {/* Extraction steam from the turbine to the two heaters and the deaerator */}
      <path className="extraction" d="M1148 102 V238 H975 V342 H600 V406 M819 342 V386 M924 342 V406" />
      <Arrow x={600} y={376} to="down" dark />
      <Arrow x={819} y={368} to="down" dark />
      <Arrow x={924} y={376} to="down" dark />
      {/* Oil to the bearings of the turbine, on the shaft */}
      <Flow of="oil thin" d="M1262 150 H1191" />
      <Flow of="oil thin" d="M1262 203 H1191 V72" />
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
      <Arrow x={470} y={70} to="right" dark />
      <Arrow x={930} y={70} to="right" dark />
      <Arrow x={1165} y={175} to="down" dark />
      <Arrow x={983} y={430} to="left" />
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
      {/* The two valves of the hotwell level: after it, so that it is the one that gets the focus */}
      <Part name="Reject" guide="hotwell">
        <rect className="hit" x={1216} y={398} width={56} height={48} />
        <Valve x={1244} y={433} open={false} />
        <Label x={1244} y={414} lines={["Reject"]} />
      </Part>
      <Part name="Makeup" guide="hotwell">
        <rect className="hit" x={1216} y={451} width={56} height={52} />
        <Valve x={1244} y={464} open={false} />
        <Label x={1244} y={496} lines={["Makeup"]} />
      </Part>
    </>
  )
}

// From the hotwell to the steam generators, and the start-up feed pump on a line of its own
function FeedwaterSide() {
  return (
    <>
      <Part name="Condensate pumps">
        <Pump x={1025} y={430} r={19} running={false} to="left" />
        <Label x={1025} y={468} lines={["Condensate", "pumps ×3"]} />
      </Part>
      <Part name="Deaerator">
        <rect className="body" x={756} y={384} width={126} height={94} rx={44} />
        <path className="water" d="M758 437 H880 C876 460 861 475 840 475 H798 C777 475 762 460 758 437 Z" />
        <Label x={819} y={422} lines={["Deaerator"]} />
      </Part>
      <Part name="Feed pumps">
        <Pump x={701} y={430} r={19} running={false} to="left" />
        <Label x={701} y={468} lines={["Feed", "pumps ×2"]} />
      </Part>
      <Part name="Low pressure heater">
        <rect className="body" x={890} y={406} width={68} height={48} rx={8} />
        <path className="detail" d="M898 430 l8 -12 l11 24 l11 -24 l11 24 l11 -12" />
        <Label x={924} y={474} lines={["Low", "pressure", "heater"]} />
      </Part>
      <Part name="High pressure heater">
        <rect className="body" x={562} y={406} width={76} height={48} rx={8} />
        <path className="detail" d="M572 430 l9 -12 l12 24 l12 -24 l12 24 l11 -12" />
        <Label x={600} y={474} lines={["High", "pressure", "heater"]} />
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
  ["oil", "Oil"],
] as const

function Legend() {
  return (
    <g className="legend">
      <rect className="key" x={478} y={96} width={300} height={220} rx={8} />
      <path className="extraction" d="M492 293 h34" />
      <text x={536} y={299}>
        Extraction steam
      </text>
      {LEGEND.map(([of, text], index) => (
        <g key={of}>
          {of === "steam" ? (
            <Steam d={`M492 ${119 + index * 29} h34`} />
          ) : (
            <Flow of={of} d={`M492 ${119 + index * 29} h34`} />
          )}
          <text x={536} y={125 + index * 29}>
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
        <Pipes />
        <Bypass />
        <ReheatSide />
        <PrimaryLoop />
        <GlandSteam />
        <TurbineSide />
        <GeneratorSide />
        <TurbineSupport />
        <CondenserSide />
        <FeedwaterSide />
        <Legend />
      </svg>
    </Chosen>
  )
}

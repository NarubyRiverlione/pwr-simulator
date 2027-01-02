/**
 * PROTOTYPE. The whole plant as one live flow diagram. A component is selected by a click; the wheel zooms, a drag moves
 * and closer in more readings appear. The four steam generators and loops are drawn as one, as the engine has them.
 */
import { useCallback, useEffect, useRef, useState } from "react"
import type { KeyboardEvent, PointerEvent, ReactNode } from "react"
import type { Snapshot } from "../../src/engine/index.ts"
import { partCritical, partLamp } from "../../src/board/alarmParts.ts"
import type { Component } from "./model.ts"

const WIDTH = 1600
const RATIO = 1000 / WIDTH
// Closer than this the details show
const DETAIL = 1050

// Where a component with gaps between its shapes and its texts takes a click: x, y, width and height
const HIT: Readonly<Record<string, readonly [number, number, number, number]>> = {
  "coolant-pumps": [262, 675, 195, 90],
  "steam-generators": [410, 175, 365, 450],
  "relief-valve": [575, 45, 130, 60],
  "isolation-valves": [735, 55, 110, 75],
  turbine: [955, 190, 390, 245],
  condenser: [1140, 470, 400, 150],
  "start-up-pump": [390, 865, 200, 120],
}

type View = { readonly x: number; readonly y: number; readonly w: number }

export const AREAS: readonly (readonly [string, View])[] = [
  ["Plant", { x: 0, y: 0, w: WIDTH }],
  ["Primary", { x: 20, y: 130, w: 960 }],
  ["Steam", { x: 380, y: 10, w: 900 }],
  ["Feedwater", { x: 360, y: 490, w: 816 }],
  ["Turbine", { x: 780, y: 90, w: 820 }],
]

// From one view to the other in a moment
function useView() {
  const [view, setView] = useState<View>(AREAS[0]?.[1] ?? { x: 0, y: 0, w: WIDTH })
  const frame = useRef(0)
  const latest = useRef(view)
  const put = useCallback((next: View) => {
    latest.current = next
    setView(next)
  }, [])
  const fly = useCallback(
    (to: View) => {
      cancelAnimationFrame(frame.current)
      const from = latest.current
      const began = performance.now()
      const length = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 450
      const move = (time: number) => {
        const part = Math.min(Math.max((time - began) / length, 0), 1)
        const eased = 1 - (1 - part) ** 3
        const mix = (a: number, b: number) => a + (b - a) * eased
        put({ x: mix(from.x, to.x), y: mix(from.y, to.y), w: mix(from.w, to.w) })
        if (part < 1) frame.current = requestAnimationFrame(move)
      }
      frame.current = requestAnimationFrame(move)
    },
    [put],
  )
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  return { view, latest, put, fly }
}

// Part of the full flow, which sets how fast the dashes run
function Pipe({ d, flow, water = false }: { d: string; flow: number; water?: boolean }) {
  const pace = flow <= 0.002 ? 0 : flow < 0.15 ? 1 : flow < 0.6 ? 2 : 3
  return (
    <g className={`pipe pace-${pace}${water ? " water" : ""}`}>
      <path d={d} />
      <path className="run" d={d} />
    </g>
  )
}

const Valve = ({ x, y, upright = false }: { x: number; y: number; upright?: boolean }) => (
  <path
    className="body"
    transform={`translate(${x} ${y})${upright ? " rotate(90)" : ""}`}
    d="M-22 -14 L22 14 V-14 L-22 14 Z"
  />
)

const PumpMark = ({ x, y, r = 20, on }: { x: number; y: number; r?: number; on: boolean }) => (
  <g className={on ? "unit on" : "unit"} transform={`translate(${x} ${y})`}>
    <circle r={r} />
    <path d={`M${r * 0.45} ${-r * 0.55} L${-r * 0.6} 0 L${r * 0.45} ${r * 0.55} Z`} />
  </g>
)

type Props = {
  snapshot: Snapshot
  components: readonly Component[]
  selected: string
  select: (id: string) => void
}

export function Diagram({ snapshot: s, components, selected, select }: Props) {
  const { view, latest, put, fly } = useView()
  const svg = useRef<SVGSVGElement>(null)
  const grip = useRef<{ x: number; y: number; view: View; moved: boolean } | null>(null)

  // React listens passively to the wheel, and the page must not scroll
  useEffect(() => {
    const element = svg.current
    if (!element) return
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      const box = element.getBoundingClientRect()
      const { x, y, w } = latest.current
      const next = Math.min(Math.max(w * Math.exp(event.deltaY * 0.0015), 350), WIDTH)
      const across = (event.clientX - box.left) / box.width
      const down = (event.clientY - box.top) / box.height
      put(
        next === WIDTH
          ? { x: 0, y: 0, w: WIDTH }
          : { x: x + (w - next) * across, y: y + (w - next) * RATIO * down, w: next },
      )
    }
    element.addEventListener("wheel", wheel, { passive: false })
    return () => element.removeEventListener("wheel", wheel)
  }, [latest, put])

  const drag = (event: PointerEvent<SVGSVGElement>) => {
    const held = grip.current
    if (!held) return
    const dx = event.clientX - held.x
    const dy = event.clientY - held.y
    if (!held.moved && Math.hypot(dx, dy) < 5) return
    if (!held.moved) event.currentTarget.setPointerCapture(event.pointerId)
    held.moved = true
    const scale = held.view.w / event.currentTarget.getBoundingClientRect().width
    put({ ...held.view, x: held.view.x - dx * scale, y: held.view.y - dy * scale })
  }

  const part = (id: string, children: ReactNode) => {
    const component = components.find((other) => other.id === id)
    if (!component) return null
    const hit = HIT[id]
    const lamp = component.part === null ? "off" : partLamp(component.part, s.alarms)
    const alarm = lamp === "off" ? "" : ` alarm ${lamp}`
    const critical = component.part !== null && partCritical(component.part, s.alarms) ? " critical" : ""
    return (
      // biome-ignore lint/a11y/useSemanticElements: an SVG has no button
      <g
        role="button"
        tabIndex={0}
        aria-label={`${component.name}: ${component.state}`}
        aria-pressed={selected === id}
        className={`part ${component.tone}${selected === id ? " selected" : ""}${alarm}${critical}`}
        onClick={() => select(id)}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === "Enter" || event.key === " ") select(id)
        }}
      >
        {hit && <rect className="hit" x={hit[0]} y={hit[1]} width={hit[2]} height={hit[3]} />}
        {children}
      </g>
    )
  }

  const steam = s.steamFlow / 1900
  const turbine = s.turbineSteamFlow / 1743
  const feed = s.feedPumpFlow / 1900
  const bypass = s.bypassOpening / 100
  const coolant = s.flow / 100
  const startUp = s.startUpFeedFlow / 100
  const condensate = s.deaeratorFlow / 1290
  const waterTop = 560 - s.steamGeneratorLevel * 3
  // From the shutdown level to full power over decades
  const glow = Math.min(Math.max((Math.log10(Math.max(s.power, 1e-6)) + 4) / 6, 0), 1)
  const banks = [s.rods.SA, s.rods.C, s.rods.D, s.rods.C, s.rods.SB]
  const detail = view.w < DETAIL

  return (
    <div className={s.speed === 0 ? "diagram paused" : "diagram"}>
      <div className="areas">
        {AREAS.map(([name, to]) => (
          <button key={name} type="button" onClick={() => fly(to)}>
            {name}
          </button>
        ))}
      </div>
      <svg
        ref={svg}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.w * RATIO}`}
        aria-label="Plant diagram"
        onPointerDown={(event) => {
          grip.current = { x: event.clientX, y: event.clientY, view, moved: false }
        }}
        onPointerMove={drag}
        onPointerUp={() => {
          grip.current = null
        }}
        onPointerCancel={() => {
          grip.current = null
        }}
      >
        <rect className="containment" x="40" y="150" width="740" height="640" rx="40" />

        <Pipe d="M235 560 H440" flow={coolant} water />
        <Pipe d="M490 620 V700 H235" flow={coolant} water />
        <Pipe d="M320 400 V560" flow={0} water />
        <Pipe d="M490 180 V110 H880" flow={steam} />
        <Pipe d="M880 110 H975 V235" flow={turbine} />
        <Pipe d="M600 110 V45" flow={s.steamReliefValveOpening / 100 + s.steamSafetyValvesOpen} />
        <Pipe d="M880 110 V540 H1150" flow={bypass} />
        <Pipe d="M1040 205 V165 H1260 V240" flow={turbine} />
        <Pipe d="M1260 300 V480" flow={turbine} />
        <Pipe d="M1260 610 V860 H1090" flow={condensate} water />
        <Pipe d="M980 850 H930 V815 H830 V850" flow={s.feedPumps[0] ? feed : 0} water />
        <Pipe d="M980 850 H930 V885 H830 V850" flow={s.feedPumps[1] ? feed : 0} water />
        <Pipe d="M830 850 H620" flow={feed} water />
        <Pipe d="M490 950 H620 V850" flow={startUp} water />
        <Pipe d="M620 850 V400 H540" flow={Math.max(feed, startUp)} water />
        <path className={s.rotorSpeed > 0 ? "shaft on" : "shaft"} d="M960 270 H1390" />
        <path className={s.breakerClosed ? "wire on" : "wire"} d="M1490 270 H1515 M1545 270 H1590" />

        {part(
          "reactor",
          <>
            <rect className="body" x="105" y="450" width="130" height="300" rx="55" />
            <rect
              className="core"
              x="125"
              y="560"
              width="90"
              height="150"
              style={{ opacity: 0.06 + 0.64 * glow }}
            />
            {banks.map((groups, index) => {
              const out = groups.reduce((sum, percent) => sum + percent, 0) / groups.length
              const at = 134 + index * 18
              return <path key={at} className="rod" d={`M${at} 480 V${560 + (100 - out) * 1.5}`} />
            })}
            <text x="170" y="330" className="name">
              Reactor
            </text>
            <text x="170" y="370" className="big">
              {s.power.toFixed(1)} %
            </text>
            <text x="170" y="405">
              {s.coolantAverage.toFixed(1)} °C
            </text>
          </>,
        )}
        {part(
          "pressurizer",
          <>
            <rect className="body" x="290" y="240" width="60" height="160" rx="28" />
            <rect
              className="level"
              x="298"
              y={392 - s.pressurizerLevel * 1.4}
              width="44"
              height={s.pressurizerLevel * 1.4}
              rx="6"
            />
            <text x="320" y="190" className="name">
              Pressurizer
            </text>
            <text x="320" y="222">
              {s.pressure.toFixed(0)} bar
            </text>
          </>,
        )}
        {part(
          "coolant-pumps",
          <>
            {s.pumps.map((on, pump) => (
              <PumpMark key={pump} x={285 + pump * 48} y={700} on={on} />
            ))}
            <text x="357" y="755" className="name">
              Coolant pumps
            </text>
          </>,
        )}
        {part(
          "steam-generators",
          <>
            <path
              className="body"
              d="M420 210 Q420 180 450 180 H530 Q560 180 560 210 V310 L540 350 V590 Q540 620 510 620 H470 Q440 620 440 590 V350 L420 310 Z"
            />
            <rect className="level" x="446" y={waterTop} width="88" height={585 - waterTop} />
            <path
              className="tubes"
              d="M460 585 V420 Q490 380 520 420 V585 M475 585 V430 Q490 408 505 430 V585"
            />
            <path className="mark" d={`M436 ${560 - s.programmedLevel * 3} h-16 l8 -8 m-8 8 l8 8`} />
            <text x="575" y="215" className="name left">
              Steam generators
            </text>
            <text x="575" y="255" className="big left">
              {s.steamGeneratorLevel.toFixed(1)} %
            </text>
            <text x="575" y="290" className="left">
              {s.steamPressure.toFixed(1)} bar
            </text>
          </>,
        )}
        {part(
          "relief-valve",
          <>
            <Valve x={600} y={75} upright />
            <text x="630" y="68" className="name left">
              Relief
            </text>
          </>,
        )}
        {part(
          "isolation-valves",
          <>
            <Valve x={790} y={110} />
            <text x="790" y="80" className="name">
              Isolation
            </text>
          </>,
        )}
        {part(
          "bypass",
          <>
            <Valve x={1010} y={540} />
            <text x="1010" y="505" className="name">
              Bypass
            </text>
            <text x="1010" y="590">
              {s.bypassOpening.toFixed(0)} %
            </text>
          </>,
        )}
        {part(
          "turbine",
          <>
            <path className="body" d="M960 240 L1050 200 V340 L960 300 Z" />
            <path className="body" d="M1180 200 L1260 240 L1340 200 V340 L1260 300 L1180 340 Z" />
            <text x="1050" y="385" className="name">
              Turbine
            </text>
            <text x="1050" y="422" className="big">
              {s.turbineLoad.toFixed(1)} %
            </text>
          </>,
        )}
        {part(
          "generator",
          <>
            <rect className="body" x="1390" y="225" width="100" height="90" rx="10" />
            <path
              className={s.breakerClosed ? "breaker on" : "breaker"}
              d={s.breakerClosed ? "M1515 270 H1545" : "M1515 270 L1542 248"}
            />
            <text x="1450" y="355" className="name">
              Generator
            </text>
            <text x="1450" y="392" className="big">
              {s.electricalOutput.toFixed(0)} MW
            </text>
          </>,
        )}
        {part(
          "condenser",
          <>
            <rect className="body" x="1150" y="480" width="220" height="130" rx="12" />
            <rect
              className="level"
              x="1158"
              y={604 - s.hotwellLevel * 0.5}
              width="204"
              height={s.hotwellLevel * 0.5}
              rx="5"
            />
            {s.coolingWaterPumps.map((on, pump) => (
              <PumpMark key={pump} x={1405 + pump * 36} y={595} r={14} on={on} />
            ))}
            {s.condensatePumps.map((on, pump) => (
              <PumpMark key={pump} x={1135 + pump * 40} y={860} r={15} on={on} />
            ))}
            <text x="1385" y="520" className="name left">
              Condenser
            </text>
            <text x="1385" y="553" className="left">
              {s.condenserPressure.toFixed(0)} mbar
            </text>
          </>,
        )}
        {part(
          "deaerator",
          <>
            <rect className="body" x="980" y="800" width="110" height="100" rx="40" />
            <rect
              className="level"
              x="1000"
              y={890 - s.deaeratorLevel * 0.8}
              width="70"
              height={s.deaeratorLevel * 0.8}
              rx="6"
            />
            <text x="1035" y="750" className="name">
              Deaerator
            </text>
            <text x="1035" y="784">
              {s.deaeratorLevel.toFixed(0)} %
            </text>
          </>,
        )}
        {part(
          "feed-pumps",
          <>
            {s.feedPumps.map((on, pump) => (
              <PumpMark key={pump} x={880} y={815 + pump * 70} r={24} on={on} />
            ))}
            <text x="885" y="945" className="name">
              Feed pumps
            </text>
            <text x="885" y="978">
              {s.feedPumpFlow.toFixed(0)} kg/s
            </text>
          </>,
        )}
        {part(
          "feedwater-valve",
          <>
            <Valve x={710} y={850} />
            <text x="725" y="902" className="name">
              Feed valve
            </text>
            <text x="725" y="935">
              {s.feedwaterValveOpening.toFixed(0)} %
            </text>
          </>,
        )}
        {part(
          "start-up-pump",
          <>
            <rect className="body" x="390" y="905" width="100" height="80" rx="8" />
            <PumpMark x={555} y={950} on={s.startUpFeedPump} />
            <text x="540" y="885" className="name">
              Start-up pump
            </text>
          </>,
        )}

        {detail && (
          <g className="details">
            <text x="340" y="545">
              Hot leg {s.hotLeg.toFixed(1)} °C
            </text>
            <text x="360" y="672">
              Cold leg {s.coldLeg.toFixed(1)} °C
            </text>
            <text x="575" y="318">
              Programmed {s.programmedLevel.toFixed(1)} %
            </text>
            <text x="690" y="100">
              {s.steamFlow.toFixed(0)} kg/s
            </text>
            <text x="630" y="88">
              {s.steamReliefValveOpening.toFixed(0)} %, safety {s.steamSafetyValvesOpen} of 5
            </text>
            <text x="1100" y="155">
              Reheater {s.lowPressureInletTemperature?.toFixed(0) ?? "–"} °C
            </text>
            <text x="1010" y="445">
              {s.rotorSpeed.toFixed(0)} rpm
            </text>
            <text x="900" y="525">
              Room {s.bypassRoom.toFixed(0)} %
            </text>
            <text x="1385" y="572">
              {s.condenserTemperature.toFixed(1)} °C
            </text>
            <text x="1400" y="625">
              Cooling water
            </text>
            <text x="1165" y="500">
              Hotwell {s.hotwellLevel.toFixed(0)} %
            </text>
            <text x="1130" y="835">
              Condensate {s.deaeratorFlow.toFixed(0)} kg/s
            </text>
            <text x="845" y="785">
              Pump 1
            </text>
            <text x="845" y="862">
              Pump 2
            </text>
            <text x="630" y="835">
              {s.feedwaterTemperature.toFixed(0)} °C
            </text>
            <text x="630" y="470">
              {s.feedwaterFlow.toFixed(0)} kg/s
            </text>
            <text x="398" y="935">
              Storage
            </text>
            <text x="398" y="955">
              {s.tankContent.toFixed(0)} m³
            </text>
            <text x="530" y="985">
              {s.startUpFeedFlow.toFixed(1)} kg/s
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}

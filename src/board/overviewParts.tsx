/**
 * What both overviews are drawn with: the diagram with its gradients, the value on an LCD, the alarm lamp, the link
 * to a page, the pipes in the colour of what flows in them, and the pumps and valves, whose colour shows whether they
 * run or are open.
 */
import type { ReactNode } from "react"
import type { Snapshot } from "../engine/index.ts"
import { partCritical, partLamp } from "./alarmParts.ts"
import type { Part } from "./alarmParts.ts"
import { shortcutOf } from "./pages.ts"
import type { Page } from "./pages.ts"

const LCD_WIDTH = 115

type DiagramProps = { title: string; height?: number; children: ReactNode }

export function Diagram({ title, height = 580, children }: DiagramProps) {
  return (
    <svg className="mimic" viewBox={`0 0 1440 ${height}`}>
      <title>{title}</title>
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
      {children}
    </svg>
  )
}

type ValueProps = {
  x: number
  y: number
  // The name above the LCD, and what tells it apart from others of that name
  name?: string
  label?: string
  width?: number
  // Yellow instead of green
  warning?: boolean
  children: string
}

// A value on its own LCD; clicks pass through to the part underneath
export function Value({ x, y, name, label = name, width = LCD_WIDTH, warning, children }: ValueProps) {
  return (
    <g className={warning ? "value warning" : "value"} role="group" aria-label={label}>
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

export const Flow = ({ of, d }: { of: string; d: string }) => <path className={`flow ${of}`} d={d} />

// Near-white, so it has a dark edge: the pipe drawn twice
export const Steam = ({ d }: { d: string }) => (
  <>
    <Flow of="edge" d={d} />
    <Flow of="steam" d={d} />
  </>
)

type PartLampProps = { part: Part; name: string; x: number; y: number; alarms: Snapshot["alarms"] }

export function PartLamp({ part, name, x, y, alarms }: PartLampProps) {
  const state = partLamp(part, alarms)
  const className = partCritical(part, alarms) ? `part-lamp ${state} critical` : `part-lamp ${state}`
  return (
    <circle role="img" aria-label={`${name} alarm: ${state}`} className={className} cx={x} cy={y} r={10} />
  )
}

type StateLampProps = { name: string; x: number; y: number; lit: boolean; state: [string, string] }

// The lamp with words of the panels, under its name: a state of the plant, not an alarm
export function StateLamp({ name, x, y, lit, state }: StateLampProps) {
  const reads = state[lit ? 0 : 1]
  return (
    <g className={lit ? "state-lamp lit" : "state-lamp"} role="status" aria-label={`${name} lamp`}>
      <text className="label" x={x} y={y - 5}>
        {name}
      </text>
      <circle className="bulb" cx={x + 8} cy={y + 9} r={7} />
      <text className="name start" x={x + 20} y={y + 14}>
        {reads}
      </text>
    </g>
  )
}

type PartLinkProps = {
  page: Page
  name: string
  // Where the key that opens the page stands: the middle of its cap, on the upper left corner of a component
  keyAt?: readonly [number, number]
  children: ReactNode
}

export function PartLink({ page, name, keyAt, children }: PartLinkProps) {
  return (
    <a className="part" href={`#${page}`} aria-label={name}>
      {children}
      {keyAt && (
        <g className="part-key" aria-hidden="true">
          <rect x={keyAt[0] - 8} y={keyAt[1] - 8} width={16} height={16} rx={3} />
          <text x={keyAt[0]} y={keyAt[1] + 5}>
            {shortcutOf(page)}
          </text>
        </g>
      )}
    </a>
  )
}

// Lines of text under each other, centred on x
export function Name({
  x,
  y,
  lines,
  className = "name",
  gap = 16,
}: {
  x: number
  y: number
  lines: string[]
  className?: string
  // From one line to the next
  gap?: number
}) {
  return (
    <>
      {lines.map((line, index) => (
        <text key={line} className={className} x={x} y={y + index * gap}>
          {line}
        </text>
      ))}
    </>
  )
}

type PumpProps = { x: number; y: number; r: number; running: boolean; to: "left" | "right" }

// The centrifugal pump of a process diagram (ISO 10628): a circle with a triangle that points the way the water flows
export function Pump({ x, y, r, running, to }: PumpProps) {
  const side = to === "right" ? 1 : -1
  const back = x - (side * r) / 2
  const half = (r * Math.sqrt(3)) / 2
  return (
    <g className={running ? "pump running" : "pump"}>
      <circle className="body" cx={x} cy={y} r={r} />
      <path className="impeller" d={`M${x + side * r} ${y} L${back} ${y - half} V${y + half} Z`} />
    </g>
  )
}

type ValveProps = { x: number; y: number; open: boolean; upright?: boolean }

// A bow tie along the pipe it is in: lying in a level pipe, upright in a vertical one
export function Valve({ x, y, open, upright }: ValveProps) {
  const shape = upright ? "l13 -18 h-26 l26 36 h-26 Z" : "l-18 -13 v26 l36 -26 v26 Z"
  return <path className={open ? "body valve open" : "body valve"} d={`M${x} ${y} ${shape}`} />
}

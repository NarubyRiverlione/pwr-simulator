/**
 * The strips with a pointer on the secondary overview: a level that stands in its vessel and a pressure that lies. They are
 * yellow from a warning and red from a trip or a scram, by the zones of the snapshot, so the overview shows whether to look
 * at a panel and the panel has the number. A green line is where the value should be.
 */
import { heightIn } from "./levelSpan.ts"
import type { LevelSpan } from "./levelSpan.ts"

type Zone = { readonly level: "alarm" | "scram"; readonly side: "above" | "below"; readonly at: number }

const THICK = 9

// Red over yellow
const bySeverity = (zones: readonly Zone[]) =>
  [...zones].sort((a, b) => Number(a.level === "scram") - Number(b.level === "scram"))

type LevelProps = {
  name: string
  x: number
  span: LevelSpan
  value: number
  zones: readonly Zone[]
  // Where the span is full, and the unit
  most?: number
  unit?: string
  // Where the value should be
  target?: number
}

export function LevelStrip({ name, x, span, value, zones, most = 100, unit = "%", target }: LevelProps) {
  const at = (level: number) => heightIn(span, level / most)
  return (
    <g className="strip" role="img" aria-label={`${name}: ${value.toFixed(0)} ${unit}`}>
      <rect className="scale-bar" x={x} y={span.full} width={THICK} height={span.empty - span.full} />
      {bySeverity(zones).map(({ level, side, at: limit }) => {
        const [top, bottom] = side === "above" ? [span.full, at(limit)] : [at(limit), span.empty]
        return (
          <rect
            key={`${level} ${side}`}
            className={level}
            x={x}
            y={top}
            width={THICK}
            height={bottom - top}
          />
        )
      })}
      <rect className="edge" x={x} y={span.full} width={THICK} height={span.empty - span.full} />
      {target !== undefined && <path className="target" d={`M${x - 8} ${at(target)} h${THICK + 12}`} />}
      <path className="pointer" d={`M${x + 4} ${at(value)} l12 -7 v14 Z`} />
    </g>
  )
}

type PressureProps = {
  x: number
  y: number
  width: number
  value: number
  zones: readonly Zone[]
  target: number
}

// On the scale of the gauge on the page "Secondary loop": decades from 10 to 1000 mbar
export function CondenserPressureBar({ x, y, width, value, zones, target }: PressureProps) {
  const at = (pressure: number) => x + (width * Math.min(2, Math.max(0, Math.log10(pressure / 10)))) / 2
  return (
    <g className="strip" role="img" aria-label={`Condenser pressure: ${value.toFixed(0)} mbar`}>
      <rect className="scale-bar" x={x} y={y} width={width} height={THICK} />
      {bySeverity(zones).map(({ level, at: limit }) => (
        <rect
          key={level}
          className={level}
          x={at(limit)}
          y={y}
          width={x + width - at(limit)}
          height={THICK}
        />
      ))}
      <rect className="edge" x={x} y={y} width={width} height={THICK} />
      <path className="target" d={`M${at(target)} ${y - 4} v${THICK + 12}`} />
      <path className="pointer" d={`M${at(value)} ${y + 5} l-7 -12 h14 Z`} />
    </g>
  )
}

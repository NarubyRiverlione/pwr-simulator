/**
 * PROTOTYPE, never to be merged. Question: what if the plant is operated from a computer screen instead of a desk with
 * switches? One screen: the plant diagram in the middle, what needs attention at the left, the selected component at the
 * right, a command line and the trends below. It uses the engine as the board does.
 */
import { useState } from "react"
import type { PointerEvent } from "react"
import { formatLimitValue, PLAYBACK_SPEEDS, SESSION_LIMITS } from "../../src/engine/index.ts"
import type { Command, Snapshot } from "../../src/engine/index.ts"
import { formatPlantTime } from "../../src/board/format.ts"
import { useHorn } from "../../src/board/useHorn.ts"
import { Alarms } from "./Alarms.tsx"
import { CommandLine } from "./CommandLine.tsx"
import { Diagram } from "./Diagram.tsx"
import { rateOf, useHistory } from "./history.ts"
import type { Key, Sample } from "./history.ts"
import { describe } from "./model.ts"
import { SidePanel } from "./SidePanel.tsx"
import { NAMES, PAST, Trend } from "./Trend.tsx"
import "./console.css"

const HEADLINES: readonly Key[] = ["power", "output", "average", "level", "steamPressure"]
const LANES: readonly (readonly Key[])[] = [["power", "load"], ["level"], ["steam", "feed"], ["average"]]
const SPANS = [
  [300, "5 min"],
  [1800, "30 min"],
  [7200, "2 h"],
] as const

// Change per minute that counts as steady
const STEADY: Partial<Record<Key, number>> = { output: 6 }

function Headline({ name, samples }: { name: Key; samples: readonly Sample[] }) {
  const [label, unit, decimals] = NAMES[name]
  const value = samples.at(-1)?.[name]
  const rate = rateOf(samples, name) * 60
  const arrow = Math.abs(rate) < (STEADY[name] ?? 0.5) ? "→" : rate > 0 ? "↗" : "↘"
  return (
    <div className="headline">
      <span>{label}</span>
      <b>
        {value?.toFixed(decimals) ?? "–"} <small>{unit}</small> <i>{arrow}</i>
      </b>
    </div>
  )
}

type Props = { snapshot: Snapshot; send: (command: Command) => void }

function Trends({
  snapshot,
  samples,
  span,
  setSpan,
}: {
  snapshot: Snapshot
  samples: readonly Sample[]
  span: number
  setSpan: (span: number) => void
}) {
  const [at, setAt] = useState<number | null>(null)
  const start = snapshot.plantTime - span * PAST
  const marks = snapshot.log.filter(({ time }) => time > start && time > 0)
  const hover = (event: PointerEvent<HTMLDivElement>) => {
    const plot = event.currentTarget.querySelector("svg")?.getBoundingClientRect()
    if (!plot) return
    const time = start + ((event.clientX - plot.left) / plot.width) * span
    setAt(time < start || time > snapshot.plantTime ? null : time)
  }
  return (
    <section aria-label="Trends" className="trends">
      <div className="spans">
        {SPANS.map(([seconds, label]) => (
          <button key={label} type="button" aria-pressed={span === seconds} onClick={() => setSpan(seconds)}>
            {label}
          </button>
        ))}
        <span>
          {at === null ? "Dashed: where it goes at this rate" : `At ${formatPlantTime(Math.max(at, 0))}`}
        </span>
      </div>
      <div className="lanes" onPointerMove={hover} onPointerLeave={() => setAt(null)}>
        {LANES.map((keys) => (
          <Trend key={keys[0]} keys={keys} snapshot={snapshot} samples={samples} span={span} at={at} />
        ))}
        <div className="marks">
          {marks.map((entry, index) => (
            <i
              key={`${entry.time}${index}`}
              className={entry.kind}
              style={{ left: `${((entry.time - start) / span) * 100}%` }}
              title={`${formatPlantTime(entry.time)} ${entry.text}`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export function Console({ snapshot, send }: Props) {
  const samples = useHistory(snapshot)
  const components = describe(snapshot)
  const [selected, select] = useState("steam-generators")
  const [span, setSpan] = useState(300)
  const [sent, setSent] = useState<string | null>(null)
  const [sound, setSound] = useState(true)
  useHorn(sound && snapshot.alarms.some(({ state }) => state === "new"))
  const run = (say: string, command: Command) => {
    setSent(say)
    send(command)
  }
  const component = components.find(({ id }) => id === selected) ?? components[0]
  const { end } = snapshot
  return (
    <div className="console">
      <header className="top">
        <strong>Unit 1</strong>
        {HEADLINES.map((name) => (
          <Headline key={name} name={name} samples={samples} />
        ))}
        <div className="playback">
          <time>{formatPlantTime(snapshot.plantTime)}</time>
          <div className="segments">
            {PLAYBACK_SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                aria-label={speed === 0 ? "Pause" : `${speed}×`}
                aria-pressed={snapshot.speed === speed}
                onClick={() => send({ type: "setSpeed", speed })}
              >
                {speed === 0 ? "❚❚" : `${speed}×`}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="sound" aria-pressed={sound} onClick={() => setSound(!sound)}>
          Horn {sound ? "on" : "off"}
        </button>
        <button type="button" className="scram" onClick={() => run("scram", { type: "scram" })}>
          SCRAM
        </button>
      </header>
      <Alarms snapshot={snapshot} samples={samples} acknowledge={() => send({ type: "acknowledge" })} />
      <div className="centre">
        <Diagram snapshot={snapshot} components={components} selected={selected} select={select} />
        <CommandLine snapshot={snapshot} components={components} select={select} run={run} sent={sent} />
      </div>
      {component && (
        <SidePanel
          key={component.id}
          component={component}
          snapshot={snapshot}
          samples={samples}
          span={span}
          run={run}
        />
      )}
      <Trends snapshot={snapshot} samples={samples} span={span} setSpan={setSpan} />
      {end && (
        <div role="alertdialog" aria-label="Session ended" className="ended">
          <h2>Session ended</h2>
          <p>
            {SESSION_LIMITS[end.limit].name}: {formatLimitValue(end.limit, end.value)}
          </p>
          <button type="button" onClick={() => send({ type: "loadPreset", preset: snapshot.preset })}>
            Start again
          </button>
        </div>
      )}
    </div>
  )
}

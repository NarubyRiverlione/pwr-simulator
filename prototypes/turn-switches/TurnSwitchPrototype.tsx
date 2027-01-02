/**
 * PROTOTYPE, never to be merged. Question: does the page "Steam generation" read and work better with turn switches and
 * red (live) and green (at rest) lamps than with push buttons and one yellow light?
 * Two variants on the existing page, by `?variant=buttons` (as it is now) and `?variant=switches`.
 */
import { useEffect, useRef, useState } from "react"
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from "react"
import { BYPASS_SETPOINT_RANGE, START_UP_FEED_MOST, STEAM_RELIEF_OPENS } from "../../src/engine/index.ts"
import type { Command, Snapshot } from "../../src/engine/index.ts"
import { BypassHeatReading } from "../../src/board/BypassHeatReading.tsx"
import { DifferenceReading } from "../../src/board/DifferenceReading.tsx"
import { formatFixed, formatTemperature } from "../../src/board/format.ts"
import { Knob } from "../../src/board/Knob.tsx"
import { Reading } from "../../src/board/Reading.tsx"
import { CardDialog, CardToggle } from "../../src/board/ReferenceCard.tsx"
import type { CardState } from "../../src/board/ReferenceCard.tsx"
import { Scale } from "../../src/board/Scale.tsx"
import { OPENING_RATE } from "../../src/board/valveControls.ts"
import "./turn-switch-prototype.css"

type Send = (command: Command) => void

// The last command given by hand, per pistol grip: true is start or open
export type Flags = Readonly<Record<string, boolean>>

// Which flag a command turns, and which way
export function flagOf(command: Command): Flags {
  if (command.type === "switchFeedPump") return { [`feed-${command.pump}`]: command.on }
  if (command.type === "switchIsolationValves") return { isolation: command.open }
  return {}
}

// ---- Lamps

type Colour = "green" | "red" | "amber" | "white"

function Bulb({ colour, lit }: { colour: Colour; lit: boolean }) {
  return <i className={`ts-bulb ${colour}${lit ? " lit" : ""}`} />
}

// Green at the left is at rest, red at the right is live; both are lit while a valve travels
function LampPair({ name, rest, live, text }: { name: string; rest: boolean; live: boolean; text: string }) {
  return (
    <span role="status" aria-label={`${name} lamps`} className="ts-pair">
      <Bulb colour="green" lit={rest} />
      <Bulb colour="red" lit={live} />
      <span>{text}</span>
    </span>
  )
}

function SingleLamp({
  name,
  colour,
  lit,
  text,
}: {
  name: string
  colour: Colour
  lit: boolean
  text: string
}) {
  return (
    <span role="status" aria-label={`${name} lamp`} className="ts-pair">
      <Bulb colour={colour} lit={lit} />
      <span>{text}</span>
    </span>
  )
}

// ---- Turning a handle: a click on its left or right half, a drag sideways or an arrow key

const DRAG = 10
const KEYS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }

const halfOf = (event: PointerEvent<HTMLElement>) => {
  const box = event.currentTarget.getBoundingClientRect()
  return event.clientX < box.left + box.width / 2 ? -1 : 1
}

type Position<T> = { value: T; label: string }

// A selector that stays where it is put, with two or three positions
function Selector<T>({
  name,
  positions,
  value,
  onTurn,
  lamps = false,
}: {
  name: string
  positions: readonly Position<T>[]
  value: T
  onTurn: (value: T) => void
  // A white lamp at each position, for the modes
  lamps?: boolean
}) {
  const from = useRef(0)
  const at = positions.findIndex((position) => position.value === value)
  const angle = positions.length === 3 ? (at - 1) * 60 : at * 90 - 45
  const turn = (step: number) => {
    const next = positions[at + step]
    if (next) onTurn(next.value)
  }
  return (
    <div role="radiogroup" aria-label={name} className={`ts-switch of-${positions.length}`}>
      {positions.map((position, index) => (
        <button
          key={position.label}
          type="button"
          role="radio"
          aria-checked={index === at}
          className={`ts-label at-${index}`}
          onClick={() => onTurn(position.value)}
        >
          {lamps && <Bulb colour="white" lit={index === at} />}
          {position.label}
        </button>
      ))}
      <button
        type="button"
        aria-label={`${name} handle`}
        title="Click a side, drag sideways or use the arrow keys"
        className="ts-handle selector"
        style={{ "--angle": `${angle}deg` } as CSSProperties}
        onPointerDown={(event) => {
          from.current = event.clientX
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerUp={(event) => {
          const moved = event.clientX - from.current
          turn(Math.abs(moved) > DRAG ? Math.sign(moved) : halfOf(event))
        }}
        onKeyDown={(event: KeyboardEvent) => {
          const step = KEYS[event.key]
          if (step === undefined) return
          event.preventDefault()
          turn(step)
        }}
      >
        <span className="ts-grip" />
      </button>
    </div>
  )
}

// A pistol grip that springs back to the middle; the flag above it keeps the colour of the last command
function PistolGrip({
  name,
  labels,
  flag,
  state,
  onTurn,
}: {
  name: string
  labels: readonly [string, string]
  flag: boolean
  // What the equipment does. With it the window shows that instead of the last command, and grey where the two differ
  state?: boolean
  onTurn: (on: boolean) => void
}) {
  const [turned, setTurned] = useState(0)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const turn = (step: number) => {
    window.clearTimeout(timer.current)
    setTurned(step)
    onTurn(step > 0)
  }
  // Long enough to be seen on a short click
  const spring = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setTurned(0), 220)
  }
  const colour = flag ? "red" : "green"
  const shown = state === undefined || state === flag ? colour : "grey"
  return (
    <div
      role="group"
      aria-label={name}
      className={`ts-switch of-2 pistol${state === undefined ? "" : " indicating"}`}
    >
      {state !== undefined && <span className={`ts-flag ${shown}`} />}
      {labels.map((label, index) => (
        <button
          key={label}
          type="button"
          className={`ts-label at-${index}`}
          onClick={() => {
            turn(index === 0 ? -1 : 1)
            spring()
          }}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        aria-label={`${name} handle, last turned to ${labels[flag ? 1 : 0]}`}
        title="Click a side or use the arrow keys; it springs back"
        className="ts-handle"
        style={{ "--angle": `${turned * 45}deg` } as CSSProperties}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          turn(halfOf(event))
        }}
        onPointerUp={spring}
        onPointerCancel={spring}
        onKeyDown={(event: KeyboardEvent) => {
          const step = KEYS[event.key]
          if (step === undefined) return
          event.preventDefault()
          if (!event.repeat) turn(step)
        }}
        onKeyUp={spring}
        onBlur={spring}
      >
        {state === undefined && <span className={`ts-flag ${shown}`} />}
        <span className="ts-grip" />
      </button>
    </div>
  )
}

// ---- The page

const MODES = [
  { value: "automatic", label: "AUTO" },
  { value: "manual", label: "MANUAL" },
] as const
const SIGNALS = [
  { value: "pressure", label: "PRESSURE" },
  { value: "temperature", label: "TEMPERATURE" },
] as const
const STANDBY = [
  { value: "off", label: "OFF" },
  { value: "standby", label: "STANDBY" },
  { value: "on", label: "ON" },
] as const
const OVERRIDE = [
  { value: false, label: "NORMAL" },
  { value: true, label: "OVERRIDE" },
] as const

const SHUT_OFF = {
  "cooling water": "Shut off, condenser not cooled",
  vacuum: "Shut off, no vacuum",
  coolant: "Shut off, coolant cold",
}

const percent = (value: number) => `${formatFixed(value, 1)} %`

function Plate({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section aria-label={name} className="plate">
      <h2>{name}</h2>
      {children}
    </section>
  )
}

type Props = { snapshot: Snapshot; send: Send; flags: Flags }

function Steam({ snapshot, send, flags }: Props) {
  const opening = snapshot.isolationValveOpening
  const travel = snapshot.isolationValves ? "Opening" : "Shutting"
  const safety = snapshot.steamSafetyValvesOpen
  const relief = snapshot.steamReliefValveOpening > 0
  return (
    <Plate name="Steam">
      <div className="readings stacked">
        <Reading name="Steam pressure" value={`${snapshot.steamPressure.toFixed(1)} bar`}>
          <Scale gauge="steamPressure" value={snapshot.steamPressure} limits={snapshot.steamPressureZones} />
        </Reading>
        <Reading name="Steam flow" value={`${snapshot.steamFlow.toFixed(0)} kg/s`} />
      </div>
      <div className="ts-row">
        <LampPair
          name="Isolation valves"
          rest={opening < 100}
          live={opening > 0}
          text={`Isolation valves: ${opening === 100 ? "open" : opening === 0 ? "shut" : travel.toLowerCase()}`}
        />
        <PistolGrip
          name="Isolation valves"
          labels={["SHUT", "OPEN"]}
          flag={flags.isolation ?? snapshot.isolationValves}
          onTurn={(open) => send({ type: "switchIsolationValves", open })}
        />
      </div>
      <div className="ts-list">
        <LampPair
          name="Steam relief valve"
          rest={!relief}
          live={relief}
          text={`Relief valve: ${relief ? "open" : "shut"}`}
        />
        <LampPair
          name="Steam safety valves"
          rest={safety === 0}
          live={safety > 0}
          text={`Safety valves: ${safety === 0 ? "shut" : `${safety} of 5 open`}`}
        />
      </div>
    </Plate>
  )
}

function SteamGenerators({ snapshot }: { snapshot: Snapshot }) {
  return (
    <Plate name="Steam generators">
      <div className="readings stacked">
        <Reading name="Steam generator level" value={percent(snapshot.steamGeneratorLevel)}>
          <Scale
            gauge="steamGeneratorLevel"
            value={snapshot.steamGeneratorLevel}
            limits={snapshot.steamGeneratorZones}
            mark={snapshot.programmedLevel}
          />
        </Reading>
      </div>
      <div className="readings">
        <Reading name="Programmed level" value={percent(snapshot.programmedLevel)} />
        <Reading name="Feedwater temperature" value={`${snapshot.feedwaterTemperature.toFixed(0)} °C`} />
        <Reading name="Feedwater flow" value={`${snapshot.feedwaterFlow.toFixed(0)} kg/s`} />
      </div>
    </Plate>
  )
}

function FeedwaterValve({ snapshot, send }: Props) {
  const opening = percent(snapshot.feedwaterValveOpening)
  return (
    <Plate name="Feedwater valve">
      <div className="readings">
        <Reading name="Valve opening" value={opening} />
      </div>
      <Selector
        name="Feedwater valve mode"
        positions={MODES}
        value={snapshot.feedwaterValveMode}
        onTurn={(mode) => send({ type: "setFeedwaterValveMode", mode })}
        lamps
      />
      <Knob
        label="Feedwater valve knob"
        value={snapshot.feedwaterValveOpening}
        text={opening}
        min={0}
        max={100}
        step={0.1}
        rate={2}
        refused={snapshot.feedwaterValveMode === "automatic"}
        onChange={(value) => send({ type: "setFeedwaterValveOpening", percent: value, held: true })}
        onRelease={() => send({ type: "releaseFeedwaterKnob" })}
      />
    </Plate>
  )
}

function StartUpFeedPump({ snapshot, send }: Props) {
  const set = `${formatFixed(snapshot.startUpFeedSetting, 1)} kg/s`
  const { startUpFeedPump: running, startUpFeedSwitch: position } = snapshot
  const off = position === "off"
  return (
    <Plate name="Start-up feed pump">
      <div className="ts-row">
        <span className="ts-list">
          <LampPair
            name="Start-up feed pump"
            rest={!running}
            live={running}
            text={running ? "Running" : "Stopped"}
          />
          <SingleLamp name="Standby" colour="amber" lit={position === "standby" && !running} text="Standby" />
        </span>
        <Selector
          name="Start-up feed pump"
          positions={STANDBY}
          value={position}
          onTurn={(next) => send({ type: "switchStartUpFeedPump", position: next })}
        />
      </div>
      <div className="readings">
        <Reading name="Flow set" value={set} />
      </div>
      <Selector
        name="Start-up flow mode"
        positions={MODES}
        value={snapshot.startUpFeedMode}
        onTurn={(mode) => send({ type: "setStartUpFeedMode", mode })}
        lamps
      />
      <Knob
        label="Start-up flow knob"
        value={snapshot.startUpFeedSetting}
        text={set}
        min={0}
        max={START_UP_FEED_MOST}
        step={0.1}
        rate={5}
        refused={off || snapshot.startUpFeedMode === "automatic"}
        onChange={(flow) => send({ type: "setStartUpFeedFlow", flow, held: true })}
        onRelease={() => send({ type: "releaseStartUpFeedKnob" })}
      />
    </Plate>
  )
}

function BypassKnob({ snapshot, send }: { snapshot: Snapshot; send: Send }) {
  const { bypassDemand, bypassSetpoint, bypassMaxOpening } = snapshot
  const onRelease = () => send({ type: "releaseBypassKnob" })
  return bypassDemand === null ? (
    <Knob
      key="setpoint"
      label="Pressure setpoint knob"
      value={bypassSetpoint}
      text={`${bypassSetpoint.toFixed(1)} bar`}
      min={BYPASS_SETPOINT_RANGE[0]}
      max={BYPASS_SETPOINT_RANGE[1]}
      step={0.1}
      rate={8}
      onChange={(bar) => send({ type: "setBypassSetpoint", bar, held: true })}
      onRelease={onRelease}
    />
  ) : (
    <Knob
      key="opening"
      label="Opening knob"
      value={bypassDemand}
      text={`${bypassDemand.toFixed(0)} %`}
      min={0}
      max={bypassMaxOpening || 100}
      step={1}
      rate={OPENING_RATE}
      onChange={(value) => send({ type: "setBypassOpening", percent: value, held: true })}
      onRelease={onRelease}
    />
  )
}

function Bypass({ snapshot, send }: Props) {
  const { bypassOpening, bypassDemand, bypassMaxOpening } = snapshot
  const shutOff = SHUT_OFF[snapshot.condenserShutOffCause ?? "coolant"]
  const limited = bypassMaxOpening === 0 ? shutOff : `Limited to ${bypassMaxOpening} %`
  return (
    <Plate name="Bypass valve">
      <div className="ts-list">
        <LampPair
          name="Bypass valve"
          rest={bypassOpening < 100}
          live={bypassOpening > 0}
          text={bypassOpening > 0 ? "Open" : "Shut"}
        />
        <SingleLamp
          name="Bypass shut-off"
          colour="amber"
          lit={bypassMaxOpening < 100}
          text={bypassMaxOpening < 100 ? limited : "Not shut off"}
        />
      </div>
      <div className="readings openings">
        <Reading name="Bypass opening" value={`${bypassOpening.toFixed(0)} %`}>
          <Scale gauge="bypassOpening" value={bypassOpening} limits={snapshot.limits} />
        </Reading>
        <Reading
          name="Opening by hand"
          value={bypassDemand === null ? "—" : `${bypassDemand.toFixed(0)} %`}
        />
      </div>
      <Selector
        name="Bypass mode"
        positions={MODES}
        value={snapshot.bypassMode}
        onTurn={(mode) => send({ type: "setBypassMode", mode })}
        lamps
      />
      <Selector
        name="Bypass signal"
        positions={SIGNALS}
        value={snapshot.bypassSignal}
        onTurn={(signal) => send({ type: "setBypassSignal", signal })}
        lamps
      />
      <div className="signals">
        <div>
          <div className="readings">
            <Reading name="Pressure setpoint" value={`${snapshot.bypassSetpoint.toFixed(1)} bar`} />
          </div>
          <BypassKnob snapshot={snapshot} send={send} />
        </div>
        <div className="readings stacked">
          <Reading name="Reference temperature" value={formatTemperature(snapshot.referenceTemperature)} />
          <DifferenceReading snapshot={snapshot} />
        </div>
      </div>
      <p className="ts-caption">Low temperature shut-off</p>
      <Selector
        name="Low temperature override"
        positions={OVERRIDE}
        value={snapshot.bypassOverride}
        onTurn={(on) => send({ type: "switchBypassOverride", on })}
        lamps
      />
    </Plate>
  )
}

function SteamRelief({ snapshot, send }: Props) {
  const opening = `${snapshot.steamReliefValveOpening.toFixed(0)} %`
  const automatic = snapshot.steamReliefValveMode === "automatic"
  return (
    <Plate name="Steam relief valve">
      <div className="readings">
        <Reading name="Steam relief opening" value={opening}>
          <Scale gauge="steamReliefOpening" value={snapshot.steamReliefValveOpening} limits={[]} />
        </Reading>
      </div>
      <Selector
        name="Steam relief mode"
        positions={MODES}
        value={snapshot.steamReliefValveMode}
        onTurn={(mode) => send({ type: "setSteamReliefMode", mode })}
        lamps
      />
      <p className="note">{automatic ? `Opens by itself from ${STEAM_RELIEF_OPENS} bar` : "\u00a0"}</p>
      <Knob
        label="Relief opening knob"
        value={snapshot.steamReliefValveOpening}
        text={opening}
        min={0}
        max={100}
        step={1}
        rate={OPENING_RATE}
        refused={automatic}
        onChange={(value) => send({ type: "setSteamReliefOpening", percent: value, held: true })}
        onRelease={() => send({ type: "releaseSteamReliefKnob" })}
      />
    </Plate>
  )
}

// On the page "Secondary loop" now; here as the example of a switch whose window is the only readout of the pump
function FeedPumps({ snapshot, send, flags }: Props) {
  return (
    <Plate name="Feed pumps">
      <div className="ts-pumps">
        {snapshot.feedPumps.map((running, pump) => {
          const flag = flags[`feed-${pump}`] ?? running
          const said = `${running ? "running" : "stopped"}${flag === running ? "" : ", not as commanded"}`
          return (
            <div key={pump}>
              <PistolGrip
                name={`Feed pump ${pump + 1}`}
                labels={["STOP", "START"]}
                flag={flag}
                state={running}
                onTurn={(on) => send({ type: "switchFeedPump", pump, on })}
              />
              <span role="status" aria-label={`Feed pump ${pump + 1}: ${said}`}>
                Pump {pump + 1}
              </span>
            </div>
          )
        })}
      </div>
    </Plate>
  )
}

export function SteamGenerationSwitches(props: Props & CardState) {
  const { snapshot, openCard, showCard } = props
  return (
    <div className="plate-columns four ts-page">
      <div className="plate-column">
        <Steam {...props} />
        <SteamGenerators snapshot={snapshot} />
      </div>
      <div className="plate-column">
        <FeedwaterValve {...props} />
        <StartUpFeedPump {...props} />
      </div>
      <div className="plate-column">
        <Bypass {...props} />
      </div>
      <div className="plate-column">
        <SteamRelief {...props} />
        <FeedPumps {...props} />
        <section aria-label="Room on the bypass" className="plate">
          <h2>Room on the bypass</h2>
          <CardToggle card="bypass-limit" openCard={openCard} showCard={showCard} />
          <div className="readings">
            <BypassHeatReading {...snapshot} />
          </div>
          <div className="readings">
            <Reading name="Bypass limit" value={percent(snapshot.bypassLimit)} />
            <Reading name="Room left" value={percent(snapshot.bypassRoom)} />
          </div>
        </section>
        <div className="card-room">
          <CardDialog card="bypass-limit" openCard={openCard} showCard={showCard} />
        </div>
      </div>
    </div>
  )
}

// ---- The bar that switches between the variants

const VARIANTS = { buttons: "A: push buttons, as now", switches: "B: turn switches" } as const
type Variant = keyof typeof VARIANTS

const fromAddress = (): Variant =>
  new URLSearchParams(window.location.search).get("variant") === "buttons" ? "buttons" : "switches"

export function useVariant() {
  const [variant, setVariant] = useState(fromAddress)
  const swap = () => {
    const next = variant === "buttons" ? "switches" : "buttons"
    const query = new URLSearchParams(window.location.search)
    query.set("variant", next)
    window.history.replaceState(null, "", `?${query}${window.location.hash}`)
    setVariant(next)
  }
  return [variant, swap] as const
}

// The looks of the panels, all in the stylesheet; `?panel=` opens one
const LOOKS = [
  ["plates", "1: loose plates, as now"],
  ["steel", "2: one painted steel desk"],
  ["modules", "3: black bolted modules"],
  ["zones", "4: colour per system, title at the side"],
] as const

function PanelLook() {
  const [at, setAt] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get("panel")
    const found = LOOKS.findIndex(([look]) => look === asked)
    // The steel desk unless asked otherwise
    return found < 0 ? 1 : found
  })
  const [look, name] = LOOKS[at] ?? LOOKS[0]
  useEffect(() => {
    document.documentElement.dataset.look = look
  }, [look])
  const next = () => {
    const to = (at + 1) % LOOKS.length
    const query = new URLSearchParams(window.location.search)
    query.set("panel", LOOKS[to]?.[0] ?? "plates")
    window.history.replaceState(null, "", `?${query}${window.location.hash}`)
    setAt(to)
  }
  return (
    <button type="button" title="Next panel look" onClick={next}>
      Panel {name} ▶
    </button>
  )
}

// The trip goes to the engine without turning the flag, as a protection would
export function PrototypeBar({
  variant,
  swap,
  trip,
  refusing,
  refuse,
}: {
  variant: Variant
  swap: () => void
  trip: () => void
  refusing: boolean
  refuse: () => void
}) {
  return (
    <div className="ts-bar">
      <button type="button" aria-label="Previous variant" onClick={swap}>
        ◀
      </button>
      <span>{VARIANTS[variant]}</span>
      <button type="button" aria-label="Next variant" onClick={swap}>
        ▶
      </button>
      {variant === "switches" && <PanelLook />}
      <button type="button" onClick={trip}>
        Trip feed pump 1
      </button>
      <label>
        <input type="checkbox" checked={refusing} onChange={refuse} />
        Refuse its start
      </label>
    </div>
  )
}

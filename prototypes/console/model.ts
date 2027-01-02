/**
 * PROTOTYPE. Each component of the plant as the console shows it: its state in a word, its readings, and its controls.
 * The side panel and the command line are both made from this, so that they can do the same things.
 */
import {
  BYPASS_SETPOINT_RANGE,
  LOAD_RATES,
  LOAD_SETPOINT_RANGE,
  START_UP_FEED_MOST,
} from "../../src/engine/index.ts"
import type { Command, Snapshot } from "../../src/engine/index.ts"
import type { Part } from "../../src/board/alarmParts.ts"
import { formatFixed, formatReactivityTenths } from "../../src/board/format.ts"
import type { Key } from "./history.ts"

export type Tone = "live" | "rest" | "moving"
export type Action = {
  readonly label: string
  // What the label reads once it is so, where that is another word
  readonly is?: string
  // How it is typed
  readonly say: string
  readonly command: Command
  // Already so
  readonly now: boolean
  // Asks for a second click
  readonly confirm?: boolean
}
export type Choice = { readonly kind: "choice"; readonly name: string; readonly actions: readonly Action[] }
export type Target = {
  readonly kind: "target"
  readonly name: string
  readonly say: string
  readonly unit: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
  // Why it cannot be set now, and what would allow it
  readonly blocked?: { readonly why: string; readonly action: Action } | undefined
  readonly command: (value: number) => Command
}
export type Control = Choice | Target
export type Component = {
  readonly id: string
  readonly name: string
  readonly part: Part | null
  readonly state: string
  readonly tone: Tone
  readonly rows: readonly (readonly [string, string])[]
  readonly controls: readonly Control[]
  readonly trend: readonly Key[]
}

const fixed = (value: number, unit: string, decimals = 1) => `${formatFixed(value, decimals)} ${unit}`

const choice = (name: string, actions: readonly Action[]): Choice => ({ kind: "choice", name, actions })

// AUTO and MANUAL of a valve or flow
const modes = (
  what: string,
  mode: "automatic" | "manual",
  command: (mode: "automatic" | "manual") => Command,
) =>
  [
    {
      label: "Automatic",
      say: `${what} automatic`,
      command: command("automatic"),
      now: mode === "automatic",
    },
    { label: "Manual", say: `${what} manual`, command: command("manual"), now: mode === "manual" },
  ] as const

const pumps = (
  name: string,
  running: readonly boolean[],
  command: (pump: number, on: boolean) => Command,
): Choice[] =>
  running.map((on, pump) =>
    choice(`${name} ${pump + 1}`, [
      {
        label: "Stop",
        is: "Stopped",
        say: `stop ${name.toLowerCase()} ${pump + 1}`,
        command: command(pump, false),
        now: !on,
        confirm: true,
      },
      {
        label: "Start",
        is: "Running",
        say: `start ${name.toLowerCase()} ${pump + 1}`,
        command: command(pump, true),
        now: on,
      },
    ]),
  )

const count = (running: readonly boolean[]) => running.filter(Boolean).length
const opened = (percent: number): [string, Tone] => {
  if (percent <= 0) return ["Shut", "rest"]
  return [percent >= 100 ? "Open" : `Open ${formatFixed(percent, 0)} %`, "live"]
}

function primarySide(s: Snapshot): Component[] {
  return [
    {
      id: "reactor",
      name: "Reactor",
      part: "reactor",
      state: s.scram === null ? (s.power > 1 ? "At power" : "Low power") : "Scrammed",
      tone: s.power > 0.1 ? "live" : "rest",
      rows: [
        ["Power", fixed(s.power, "%")],
        ["Coolant average", fixed(s.coolantAverage, "°C")],
        ["Reference temperature", fixed(s.referenceTemperature, "°C")],
        ["Reactivity", formatReactivityTenths(s.reactivity)],
        ["Boron", fixed(s.boron, "ppm", 0)],
        ["Margin to boiling", fixed(s.marginToBoiling, "K")],
      ],
      controls: [],
      trend: ["power", "load"],
    },
    {
      id: "pressurizer",
      name: "Pressurizer",
      part: "pressurizer",
      state: s.pressureControl ? "Pressure control on" : "Pressure control off",
      tone: s.pressureControl ? "live" : "rest",
      rows: [
        ["Pressure", fixed(s.pressure, "bar")],
        ["Level", fixed(s.pressurizerLevel, "%")],
      ],
      controls: [],
      trend: ["primaryPressure"],
    },
    {
      id: "coolant-pumps",
      name: "Coolant pumps",
      part: "pumps",
      state: `${count(s.pumps)} of 4 running`,
      tone: count(s.pumps) > 0 ? "live" : "rest",
      rows: [
        ["Coolant flow", fixed(s.flow, "%")],
        ["Hot leg", fixed(s.hotLeg, "°C")],
        ["Cold leg", fixed(s.coldLeg, "°C")],
      ],
      controls: [],
      trend: ["average"],
    },
  ]
}

function steamSide(s: Snapshot): Component[] {
  const isolation = s.isolationValveOpening
  const travelling = isolation > 0 && isolation < 100
  const [relief, reliefTone] = opened(s.steamReliefValveOpening)
  const reliefModes = modes("relief valve", s.steamReliefValveMode, (mode) => ({
    type: "setSteamReliefMode",
    mode,
  }))
  return [
    {
      id: "steam-generators",
      name: "Steam generators",
      part: "steamGenerator",
      state: s.steamFlow > 1 ? "Steaming" : "No steam flow",
      tone: s.steamFlow > 1 ? "live" : "rest",
      rows: [
        ["Level", fixed(s.steamGeneratorLevel, "%")],
        ["Programmed level", fixed(s.programmedLevel, "%")],
        ["Steam pressure", fixed(s.steamPressure, "bar")],
        ["Steam flow", fixed(s.steamFlow, "kg/s", 0)],
        ["Feedwater flow", fixed(s.feedwaterFlow, "kg/s", 0)],
      ],
      controls: [feedwaterTarget(s), isolationChoice(s)],
      trend: ["level"],
    },
    {
      id: "isolation-valves",
      name: "Isolation valves",
      part: null,
      state: travelling ? (s.isolationValves ? "Opening" : "Shutting") : isolation > 0 ? "Open" : "Shut",
      tone: travelling ? "moving" : isolation > 0 ? "live" : "rest",
      rows: [["Opening", fixed(isolation, "%", 0)]],
      controls: [isolationChoice(s)],
      trend: ["steam"],
    },
    {
      id: "relief-valve",
      name: "Relief valve",
      part: null,
      state: relief,
      tone: reliefTone,
      rows: [
        ["Opening", fixed(s.steamReliefValveOpening, "%", 0)],
        ["Safety valves open", `${s.steamSafetyValvesOpen} of 5`],
        ["Steam pressure", fixed(s.steamPressure, "bar")],
      ],
      controls: [
        choice("Mode", reliefModes),
        {
          kind: "target",
          name: "Opening",
          say: "relief valve",
          unit: "%",
          value: s.steamReliefValveOpening,
          min: 0,
          max: 100,
          step: 5,
          blocked:
            s.steamReliefValveMode === "automatic"
              ? { why: "In automatic", action: reliefModes[1] }
              : undefined,
          command: (percent) => ({ type: "setSteamReliefOpening", percent }),
        },
      ],
      trend: ["steamPressure"],
    },
  ]
}

const isolationChoice = (s: Snapshot): Choice =>
  choice("Isolation valves", [
    {
      label: "Shut",
      say: "shut isolation valves",
      command: { type: "switchIsolationValves", open: false },
      now: !s.isolationValves,
      confirm: true,
    },
    {
      label: "Open",
      say: "open isolation valves",
      command: { type: "switchIsolationValves", open: true },
      now: s.isolationValves,
    },
  ])

const feedwaterModes = (s: Snapshot) =>
  modes("feedwater valve", s.feedwaterValveMode, (mode) => ({ type: "setFeedwaterValveMode", mode }))

const feedwaterTarget = (s: Snapshot): Target => ({
  kind: "target",
  name: "Feedwater valve",
  say: "feedwater valve",
  unit: "%",
  value: s.feedwaterValveOpening,
  min: 0,
  max: 100,
  step: 1,
  blocked:
    s.feedwaterValveMode === "automatic"
      ? { why: "Level control has the valve", action: feedwaterModes(s)[1] }
      : undefined,
  command: (percent) => ({ type: "setFeedwaterValveOpening", percent }),
})

function feedSide(s: Snapshot): Component[] {
  const startUpOff = s.startUpFeedSwitch === "off"
  const startUpModes = modes("start-up flow", s.startUpFeedMode, (mode) => ({
    type: "setStartUpFeedMode",
    mode,
  }))
  const startUpBlock = startUpOff ? "The pump is off" : "Level control has the flow"
  return [
    {
      id: "feedwater-valve",
      name: "Feedwater valve",
      part: null,
      state: s.feedwaterValveMode === "automatic" ? "Automatic" : "Manual",
      tone: s.feedwaterValveOpening > 0 ? "live" : "rest",
      rows: [
        ["Opening", fixed(s.feedwaterValveOpening, "%")],
        ["Feedwater flow", fixed(s.feedwaterFlow, "kg/s", 0)],
        ["Feedwater temperature", fixed(s.feedwaterTemperature, "°C", 0)],
      ],
      controls: [choice("Mode", feedwaterModes(s)), feedwaterTarget(s)],
      trend: ["valve"],
    },
    {
      id: "feed-pumps",
      name: "Feed pumps",
      part: "feedPumps",
      state:
        s.feedPumpsTripped === null ? `${count(s.feedPumps)} of 2 running` : `Tripped: ${s.feedPumpsTripped}`,
      tone: count(s.feedPumps) > 0 ? "live" : "rest",
      rows: [
        ["Feed pump flow", fixed(s.feedPumpFlow, "kg/s", 0)],
        ["Steam flow", fixed(s.steamFlow, "kg/s", 0)],
        ["Short of steam flow", fixed(Math.max(s.steamFlow - s.feedwaterFlow, 0), "kg/s", 0)],
      ],
      controls: pumps("Feed pump", s.feedPumps, (pump, on) => ({ type: "switchFeedPump", pump, on })),
      trend: ["steam", "feed"],
    },
    {
      id: "start-up-pump",
      name: "Start-up pump",
      part: null,
      state: s.startUpFeedPump ? "Running" : startUpOff ? "Off" : "Standby",
      tone: s.startUpFeedPump ? "live" : "rest",
      rows: [
        ["Flow", fixed(s.startUpFeedFlow, "kg/s")],
        ["Storage tank", fixed(s.tankContent, "m³", 0)],
      ],
      controls: [
        choice(
          "Pump",
          (["off", "standby", "on"] as const).map((position) => ({
            label: position[0]?.toUpperCase() + position.slice(1),
            say: `start-up pump ${position}`,
            command: { type: "switchStartUpFeedPump", position },
            now: s.startUpFeedSwitch === position,
          })),
        ),
        choice("Flow mode", startUpModes),
        {
          kind: "target",
          name: "Flow",
          say: "start-up flow",
          unit: "kg/s",
          value: s.startUpFeedSetting,
          min: 0,
          max: START_UP_FEED_MOST,
          step: 5,
          blocked:
            startUpOff || s.startUpFeedMode === "automatic"
              ? { why: startUpBlock, action: startUpModes[1] }
              : undefined,
          command: (flow) => ({ type: "setStartUpFeedFlow", flow }),
        },
      ],
      trend: ["startUp"],
    },
  ]
}

function bypass(s: Snapshot): Component {
  const [state, tone] = opened(s.bypassOpening)
  const mode = modes("bypass", s.bypassMode, (next) => ({ type: "setBypassMode", mode: next }))
  const signal = (next: "pressure" | "temperature", label: string): Action => ({
    label,
    say: `bypass on ${next}`,
    command: { type: "setBypassSignal", signal: next },
    now: s.bypassSignal === next,
  })
  return {
    id: "bypass",
    name: "Bypass valve",
    part: "bypass",
    state: s.bypassMaxOpening === 0 ? "Shut off" : state,
    tone,
    rows: [
      ["Opening", fixed(s.bypassOpening, "%", 0)],
      ["Room on the bypass", fixed(s.bypassRoom, "%")],
      ["Steam pressure", fixed(s.steamPressure, "bar")],
      ["Off reference", fixed(s.coolantAverage - s.referenceTemperature, "K")],
    ],
    controls: [
      choice("Mode", mode),
      choice("Works on", [signal("pressure", "Pressure"), signal("temperature", "Temperature")]),
      {
        kind: "target",
        name: "Pressure setpoint",
        say: "bypass setpoint",
        unit: "bar",
        value: s.bypassSetpoint,
        min: BYPASS_SETPOINT_RANGE[0],
        max: BYPASS_SETPOINT_RANGE[1],
        step: 0.5,
        command: (bar) => ({ type: "setBypassSetpoint", bar }),
      },
      {
        kind: "target",
        name: "Opening by hand",
        say: "bypass opening",
        unit: "%",
        value: s.bypassDemand ?? s.bypassOpening,
        min: 0,
        max: 100,
        step: 5,
        blocked: s.bypassMode === "automatic" ? { why: "In automatic", action: mode[1] } : undefined,
        command: (percent) => ({ type: "setBypassOpening", percent }),
      },
    ],
    trend: ["bypass"],
  }
}

function turbineSide(s: Snapshot): Component[] {
  return [
    {
      id: "turbine",
      name: "Turbine",
      part: "turbine",
      state: s.turbineTripped ? "Tripped" : s.breakerClosed ? "On load" : "Running free",
      tone: s.turbineTripped ? "rest" : "live",
      rows: [
        ["Turbine load", fixed(s.turbineLoad, "%")],
        ["Speed", fixed(s.rotorSpeed, "rpm", 0)],
        ["Steam to turbine", fixed(s.turbineSteamFlow, "kg/s", 0)],
      ],
      controls: [
        {
          kind: "target",
          name: "Load setpoint",
          say: "load",
          unit: "%",
          value: s.loadSetpoint,
          min: LOAD_SETPOINT_RANGE[0],
          max: LOAD_SETPOINT_RANGE[1],
          step: 5,
          command: (percent) => ({ type: "setLoadSetpoint", percent }),
        },
        choice(
          "Rate, % per minute",
          LOAD_RATES.map((rate) => ({
            label: `${rate}`,
            say: `load rate ${rate}`,
            command: { type: "setLoadRate", rate },
            now: s.loadRate === rate,
          })),
        ),
        choice("Protection", [
          { label: "Hold load", say: "hold load", command: { type: "holdLoad" }, now: false },
          {
            label: "Trip turbine",
            is: "Tripped",
            say: "trip turbine",
            command: { type: "tripTurbine" },
            now: s.turbineTripped,
            confirm: true,
          },
        ]),
      ],
      trend: ["power", "load"],
    },
    {
      id: "generator",
      name: "Generator",
      part: null,
      state: s.breakerClosed ? "On the grid" : "Off the grid",
      tone: s.breakerClosed ? "live" : "rest",
      rows: [["Output", fixed(s.electricalOutput, "MW", 0)]],
      controls: [],
      trend: ["output"],
    },
    {
      id: "condenser",
      name: "Condenser",
      part: "condenser",
      state: s.condenserShutOff ? "Not available" : "Available",
      tone: count(s.coolingWaterPumps) > 0 ? "live" : "rest",
      rows: [
        ["Pressure", fixed(s.condenserPressure, "mbar", 0)],
        ["Temperature", fixed(s.condenserTemperature, "°C")],
        ["Hotwell level", fixed(s.hotwellLevel, "%")],
        ["Cooling water pumps", `${count(s.coolingWaterPumps)} of 4`],
        ["Condensate pumps", `${count(s.condensatePumps)} of 3`],
      ],
      controls: [],
      trend: ["vacuum"],
    },
    {
      id: "deaerator",
      name: "Deaerator",
      part: "deaerator",
      state: s.deaeratorHeating ? "Heated" : "Not heated",
      tone: s.deaeratorFlow > 0 ? "live" : "rest",
      rows: [
        ["Level", fixed(s.deaeratorLevel, "%")],
        ["Pressure", fixed(s.deaeratorPressure, "bar")],
        ["Temperature", fixed(s.deaeratorTemperature, "°C", 0)],
      ],
      controls: [],
      trend: ["deaerator"],
    },
  ]
}

export const describe = (s: Snapshot): Component[] => [
  ...primarySide(s),
  ...steamSide(s),
  ...feedSide(s),
  bypass(s),
  ...turbineSide(s),
]

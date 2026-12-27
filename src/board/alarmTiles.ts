/**
 * The tile of each alarm on the annunciator: its short text, and the system whose row of the warnings panel has it,
 * named after the page where the operator sees or works on the quantity. A new alarm does not type check until it
 * has both here. The full names stay in the engine.
 */
import type { AlarmId } from "../engine/index.ts"
import type { Page } from "./pages.ts"

export type System = Exclude<Page, "primary-overview" | "secondary-overview">

// The rows of the warnings panel, top to bottom
export const SYSTEMS: readonly System[] = ["reactor", "primary", "secondary", "condenser"]

type Tile = { readonly text: string; readonly system: System }

export const ALARM_TILES: Readonly<Record<AlarmId, Tile>> = {
  scram: { text: "Scram", system: "reactor" },
  "short-period": { text: "Short period", system: "reactor" },
  "coolant-cold": { text: "Coolant cold", system: "reactor" },
  "margin-low": { text: "Boiling margin low", system: "primary" },
  "pressure-low": { text: "Pressure low", system: "primary" },
  "pressure-high": { text: "Pressure high", system: "primary" },
  "pressurizer-valve-open": { text: "Pressurizer valve open", system: "primary" },
  "bypass-near-limit": { text: "Bypass near limit", system: "secondary" },
  "bypass-at-limit": { text: "Bypass at limit", system: "secondary" },
  "steam-relief-open": { text: "Steam relief open", system: "secondary" },
  "steam-safety-open": { text: "Steam safety open", system: "secondary" },
  "steam-generator-low": { text: "Steam generator low", system: "secondary" },
  "steam-generator-high": { text: "Steam generator high", system: "secondary" },
  "condenser-pressure-high": { text: "Pressure high", system: "condenser" },
  "hotwell-low": { text: "Hotwell low", system: "condenser" },
  "hotwell-high": { text: "Hotwell high", system: "condenser" },
  "tank-low": { text: "Tank low", system: "condenser" },
  "deaerator-low": { text: "Deaerator low", system: "condenser" },
  "deaerator-high": { text: "Deaerator high", system: "condenser" },
  "flow-low": { text: "Flow low", system: "primary" },
  "delta-t-high": { text: "Delta T high", system: "primary" },
  "rhr-on": { text: "RHR on", system: "primary" },
  "power-high": { text: "Power high", system: "reactor" },
  "count-rate-rising": { text: "Neutrons rising", system: "reactor" },
}

/**
 * The tile of each alarm on the annunciator: its short text, and the system whose row of the warnings panel has it,
 * named after the page where the operator sees or works on the quantity. A new alarm does not type check until it
 * has both here. The full names stay in the engine.
 */
import type { AlarmId } from "../engine/index.ts"
import type { Page } from "./pages.ts"

export type System = Exclude<Page, "primary-overview" | "secondary-overview">

// The rows of the warnings panel, top to bottom
export const SYSTEMS: readonly System[] = ["reactor", "primary", "steam-generation", "secondary", "turbine"]

type Tile = { readonly text: string; readonly system: System }

export const ALARM_TILES: Readonly<Record<AlarmId, Tile>> = {
  scram: { text: "Scram", system: "reactor" },
  "turbine-trip": { text: "Turbine trip", system: "turbine" },
  "short-period": { text: "Short period", system: "reactor" },
  "coolant-cold": { text: "Coolant cold", system: "reactor" },
  "off-programme": { text: "Coolant off programme", system: "reactor" },
  "margin-low": { text: "Boiling margin low", system: "primary" },
  "pressure-low": { text: "Pressure low", system: "primary" },
  "pressure-high": { text: "Pressure high", system: "primary" },
  "pressurizer-valve-open": { text: "Pressurizer valve open", system: "primary" },
  "bypass-near-limit": { text: "Bypass near limit", system: "steam-generation" },
  "bypass-at-limit": { text: "Bypass at limit", system: "steam-generation" },
  "steam-relief-open": { text: "Steam relief open", system: "steam-generation" },
  "steam-safety-open": { text: "Steam safety open", system: "steam-generation" },
  "steam-generator-low": { text: "Steam generator low", system: "steam-generation" },
  "steam-generator-high": { text: "Steam generator high", system: "steam-generation" },
  "condenser-pressure-high": { text: "Condenser pressure high", system: "secondary" },
  "hotwell-low": { text: "Hotwell low", system: "secondary" },
  "hotwell-high": { text: "Hotwell high", system: "secondary" },
  "tank-low": { text: "Tank low", system: "secondary" },
  "deaerator-low": { text: "Deaerator low", system: "secondary" },
  "deaerator-high": { text: "Deaerator high", system: "secondary" },
  "feed-pumps-tripped": { text: "Feed pumps tripped", system: "secondary" },
  "flow-low": { text: "Flow low", system: "primary" },
  "delta-t-high": { text: "Delta T high", system: "primary" },
  "rhr-on": { text: "RHR on", system: "primary" },
  "power-high": { text: "Power high", system: "reactor" },
  "startup-scram-near": { text: "Startup scram near", system: "reactor" },
  "count-rate-rising": { text: "Neutrons rising", system: "reactor" },
  "cold-margin-low": { text: "Shutdown margin low", system: "reactor" },
  "exhaust-moisture-high": { text: "Exhaust moisture high", system: "turbine" },
  "lube-oil-low": { text: "Lube oil low", system: "turbine" },
  "turning-gear-tripped": { text: "Gear tripped", system: "turbine" },
  "gland-seal-lost": { text: "Seal lost", system: "turbine" },
}

/**
 * The high and low pressure turbine (ADR 0021, ADR 0023) as pure functions, in bar absolute, kg/s and kJ/kg. Each
 * section expands at constant entropy to its outlet pressure and keeps a share of that enthalpy drop. Steam leaves on
 * the way for the high pressure heater, the deaerator and the low pressure heater; between the sections the moisture
 * separator takes most of the water out, the reheater heats the rest with main steam, and inside the low pressure
 * turbine a part of its inlet drains to the condenser. The main steam of the reheater does not pass the high pressure
 * turbine: its flow follows from the heat it has to give, and it leaves as water at its own pressure. The shaft work per
 * kg at the inlet is what the steam brought, that of the reheater included, less what every stream carries away. Values
 * are in docs/research/extraction-steam-and-full-power.md, sections 1 to 3.
 */
import { FULL_LOAD_TURBINE_STEAM } from "./feedwater.ts"
import { atPressure } from "./saturation.ts"
import { type Steam, steamWith, temperatureWith, waterWith } from "./steamTable.ts"
import { steam } from "./water/index.ts"

export const HIGH_PRESSURE_EFFICIENCY = 0.77 // (A)
export const LOW_PRESSURE_EFFICIENCY = 0.73 // (A)
// bar between the sections at full load steam flow
const FULL_LOAD_BETWEEN = 12.5
// bar of the extraction steam at full load, for the high pressure heater, the deaerator and the low pressure heater
export const HIGH_PRESSURE_EXTRACTION = 26.5 // (A)
export const DEAERATOR_EXTRACTION = 7 // (A)
export const LOW_PRESSURE_EXTRACTION = 4 // (A)
// Part of the moisture that the separator takes out of the high pressure exhaust
export const SEPARATOR_SHARE = 0.95
// Part of the low pressure inlet that drains as water to the condenser (A)
export const LOW_PRESSURE_DRAIN = 0.07 // (A)
// °C at the low pressure inlet with the reheater at full, at every load
export const REHEATED_TEMPERATURE = 263
// kJ/kg of that water, as the published balance has it (A)
const DRAIN_ENTHALPY = 1000 // (A)
// Dryness at which the low pressure turbine has its own efficiency (A)
const RATED_DRYNESS = 0.95 // (A)

// bar of an extraction at this turbine flow, from its pressure at full load
export const extractionPressure = (fullLoad: number, flow: number) =>
  (fullLoad * Math.max(flow, 0)) / FULL_LOAD_TURBINE_STEAM

export const betweenPressure = (flow: number, condenserPressure: number) =>
  Math.max(extractionPressure(FULL_LOAD_BETWEEN, flow), condenserPressure)

// The steam after an expansion without loss, at constant entropy; as it is with nothing to expand into
const withoutLoss = (inlet: Steam, outletPressure: number): Steam =>
  outletPressure >= inlet.pressure ? inlet : steamWith(outletPressure, "entropy", inlet.entropy)

// A section with nothing to expand into leaves the steam as it is. The expansion without loss can be passed in, where
// more than one efficiency starts from it
export function expand(
  inlet: Steam,
  outletPressure: number,
  efficiency: number,
  ideal: Steam = withoutLoss(inlet, outletPressure),
): Steam {
  if (outletPressure >= inlet.pressure) return inlet
  return steamWith(
    outletPressure,
    "enthalpy",
    inlet.enthalpy - efficiency * (inlet.enthalpy - ideal.enthalpy),
  )
}

// The kg that leave for the heaters and the deaerator, for each kg at the turbine inlet
export type Bleed = {
  readonly highPressure: number
  readonly deaerator: number
  readonly lowPressure: number
}

export const NO_BLEED: Bleed = { highPressure: 0, deaerator: 0, lowPressure: 0 }

// One stream out of the turbine: kg for each kg at its inlet, or kg/s, and kJ/kg
export type Stream = { readonly flow: number; readonly enthalpy: number }

export type Expansion = {
  // At the outlet of each section
  readonly between: Steam
  readonly exhaust: Steam
  // kJ to the shaft for each kg at the inlet
  readonly drop: number
  // Main steam of the reheater for each kg at the inlet, beside that kg, and the kJ/kg of its drain
  readonly reheater: Stream
  // °C of the steam that leaves the separator, and at the inlet of the low pressure turbine behind the reheater
  readonly separatorOutlet: number
  readonly lowPressureInlet: number
  readonly streams: {
    readonly highPressureHeater: Stream
    readonly deaerator: Stream
    readonly separatorDrain: Stream
    readonly lowPressureHeater: Stream
    readonly lowPressureDrain: Stream
    readonly exhaust: Stream
  }
}

// bar of saturation that the steam table begins with, so that a flow of nothing has an extraction too
const LOWEST_PRESSURE = 0.0062

// The low pressure turbine, with its extraction and its drain, at this efficiency; kg for each kg at the turbine inlet.
// The drain takes water out on the way and leaves the steam as it expands, so its latent heat has gone to the shaft
function lowPressure(
  inlet: Steam,
  flow: number,
  drawAt: number,
  ideal: Steam,
  condenser: number,
  bled: number,
  efficiency: number,
) {
  const drawn = expand(inlet, drawAt, efficiency, ideal)
  const exhaust = expand(drawn, condenser, efficiency)
  const extracted = Math.min(bled, flow)
  // Without a pressure to expand through there is no water to drain
  const drained = inlet.pressure > condenser ? Math.min(LOW_PRESSURE_DRAIN * flow, flow - extracted) : 0
  return {
    exhaust,
    lowPressureHeater: { flow: extracted, enthalpy: drawn.enthalpy },
    lowPressureDrain: { flow: drained, enthalpy: DRAIN_ENTHALPY },
    out: { flow: flow - extracted - drained, enthalpy: exhaust.enthalpy },
  }
}

// The steam behind the reheater at this share, 0 to 1, of its full heating. The main steam cannot heat past its own
// temperature, and steam that is as warm as it would be heated stays as it is
function reheat(dried: Steam, main: Steam, share: number): Steam {
  if (share <= 0) return dried
  const target = Math.min(REHEATED_TEMPERATURE, atPressure(main.pressure).temperature)
  if (target <= atPressure(dried.pressure).temperature) return dried
  const full = steam(target, dried.pressure)
  if (full === null) return dried
  const heat = share * Math.max(full.enthalpy - dried.enthalpy, 0)
  return steamWith(dried.pressure, "enthalpy", dried.enthalpy + heat)
}

function expandSections(
  inlet: Steam,
  flow: number,
  condenserPressure: number,
  bleed: Bleed,
  reheaterShare: number,
): Expansion {
  const betweenAt = betweenPressure(flow, condenserPressure)
  const drawAt = Math.min(
    Math.max(extractionPressure(HIGH_PRESSURE_EXTRACTION, flow), betweenAt, LOWEST_PRESSURE),
    inlet.pressure,
  )
  const drawn = expand(inlet, drawAt, HIGH_PRESSURE_EFFICIENCY)
  const between = expand(drawn, betweenAt, HIGH_PRESSURE_EFFICIENCY)
  const highPressureHeater = { flow: bleed.highPressure, enthalpy: drawn.enthalpy }
  const deaerator = { flow: bleed.deaerator, enthalpy: between.enthalpy }
  const toSeparator = 1 - highPressureHeater.flow - deaerator.flow
  const water = waterWith(between.pressure)
  const separatorDrain = { flow: toSeparator * between.moisture * SEPARATOR_SHARE, enthalpy: water }
  const onward = toSeparator - separatorDrain.flow
  const dried = steamWith(
    between.pressure,
    "enthalpy",
    (between.enthalpy * toSeparator - water * separatorDrain.flow) / onward,
  )
  const pressure = extractionPressure(LOW_PRESSURE_EXTRACTION, flow)
  const reheated = reheat(dried, inlet, reheaterShare)
  const condensed = waterWith(inlet.pressure)
  const heating = onward * (reheated.enthalpy - dried.enthalpy)
  const reheater = { flow: heating / (inlet.enthalpy - condensed), enthalpy: condensed }
  const lowDrawAt = Math.min(Math.max(pressure, condenserPressure), reheated.pressure)
  const lowIdeal = withoutLoss(reheated, lowDrawAt)
  const run = (efficiency: number) =>
    lowPressure(reheated, onward, lowDrawAt, lowIdeal, condenserPressure, bleed.lowPressure, efficiency)
  // Moisture costs efficiency: that of the outlet at the efficiency of dry steam is close enough to the one it ends at
  const moisture = (reheated.moisture + run(LOW_PRESSURE_EFFICIENCY).exhaust.moisture) / 2
  const low = run((LOW_PRESSURE_EFFICIENCY * (1 - moisture)) / RATED_DRYNESS)
  const streams = {
    highPressureHeater,
    deaerator,
    separatorDrain,
    lowPressureHeater: low.lowPressureHeater,
    lowPressureDrain: low.lowPressureDrain,
    exhaust: low.out,
  }
  const carried = Object.values(streams).reduce((sum, stream) => sum + stream.flow * stream.enthalpy, 0)
  return {
    between,
    exhaust: low.exhaust,
    drop: inlet.enthalpy + heating - carried,
    reheater,
    separatorOutlet: temperatureWith(between.pressure, dried.enthalpy),
    lowPressureInlet: temperatureWith(between.pressure, reheated.enthalpy),
    streams,
  }
}

// Every number the expansion follows from
const inputsOf = (inlet: Steam, flow: number, condenserPressure: number, bleed: Bleed, share: number) => [
  inlet.pressure,
  inlet.enthalpy,
  inlet.entropy,
  inlet.moisture,
  flow,
  condenserPressure,
  bleed.highPressure,
  bleed.deaerator,
  bleed.lowPressure,
  share,
]

// The speed control and the primary loop ask for the same expansion in a step, so the last one is kept. It is given
// again only for exactly the same numbers, so the answer never depends on what was asked before
let last: { readonly inputs: readonly number[]; readonly expansion: Expansion } | null = null

// Both sections in a row, at this flow of steam in kg/s. With no flow the pressure between them is that of the condenser
export function expandTurbine(
  inlet: Steam,
  flow: number,
  condenserPressure: number,
  bleed: Bleed = NO_BLEED,
  reheaterShare = 0,
): Expansion {
  const inputs = inputsOf(inlet, flow, condenserPressure, bleed, reheaterShare)
  if (last?.inputs.every((value, i) => Object.is(value, inputs[i]))) return last.expansion
  const expansion = expandSections(inlet, flow, condenserPressure, bleed, reheaterShare)
  last = { inputs, expansion }
  return expansion
}

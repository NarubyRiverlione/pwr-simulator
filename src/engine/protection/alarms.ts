/**
 * The alarm life cycle (ADR 0007): off, new, acknowledged, and cleared before it was acknowledged. A later alarm
 * is added as an entry in ALARMS with its condition in protection.ts.
 */

export const VALVE_ALARM = "pressurizer-valve-open"

export const ALARMS = [
  { id: "scram", name: "Scram" },
  { id: "turbine-trip", name: "Turbine trip" },
  { id: "short-period", name: "Short period, withdrawal blocked" },
  { id: "coolant-cold", name: "Coolant cold, withdrawal blocked" },
  { id: "off-programme", name: "Coolant off programme" },
  { id: "margin-low", name: "Margin to boiling low" },
  { id: "pressure-low", name: "Pressurizer pressure low" },
  { id: "pressure-high", name: "Pressurizer pressure high" },
  { id: VALVE_ALARM, name: "Pressurizer relief or safety valve open" },
  { id: "bypass-near-limit", name: "Bypass near its limit" },
  { id: "bypass-at-limit", name: "Bypass at its limit" },
  { id: "steam-relief-open", name: "Steam relief valve open" },
  { id: "steam-safety-open", name: "Steam safety valve open" },
  { id: "steam-generator-low", name: "Steam generator level low" },
  { id: "steam-generator-high", name: "Steam generator level high" },
  { id: "condenser-pressure-high", name: "Condenser pressure high" },
  { id: "hotwell-low", name: "Hotwell level low" },
  { id: "hotwell-high", name: "Hotwell level high" },
  { id: "tank-low", name: "Storage tank low" },
  { id: "deaerator-low", name: "Deaerator level low" },
  { id: "deaerator-high", name: "Deaerator level high" },
  { id: "feed-pumps-tripped", name: "Feed pumps tripped" },
  { id: "flow-low", name: "Coolant flow low" },
  { id: "delta-t-high", name: "Delta T high" },
  { id: "rhr-on", name: "RHR on, no heat-up" },
  { id: "power-high", name: "Power high" },
  { id: "startup-scram-near", name: "Startup scram near" },
  { id: "count-rate-rising", name: "Neutron level rising while shut down" },
  { id: "cold-margin-low", name: "Cold shutdown margin low" },
  { id: "lube-oil-low", name: "Lube oil pressure low" },
  { id: "turning-gear-tripped", name: "Turning gear tripped" },
  { id: "gland-seal-lost", name: "Gland seal lost" },
  { id: "exhaust-moisture-high", name: "Exhaust moisture high" },
] as const

export type AlarmId = (typeof ALARMS)[number]["id"]

export type AlarmState = "new" | "acknowledged" | "cleared"

export type Alarm = {
  readonly id: AlarmId
  readonly state: AlarmState
  // What set it off, where the name does not say: the first cause of a scram or of a pump trip
  readonly cause?: string
}

// An alarm whose condition stands is on; its cause is optional
export type AlarmConditions = Readonly<Record<AlarmId, { readonly cause?: string } | boolean>>

// A condition that has just come on
function raise(id: AlarmId, condition: { readonly cause?: string } | true): Alarm {
  const cause = condition === true ? undefined : condition.cause
  return { id, state: "new", ...(cause === undefined ? {} : { cause }) }
}

// A condition that has just gone: an alarm not yet seen stays lit as cleared, a seen one goes out
function clear(lit: Map<AlarmId, Alarm>, id: AlarmId): void {
  const alarm = lit.get(id)
  if (alarm?.state === "new") lit.set(id, { ...alarm, state: "cleared" })
  else if (alarm?.state === "acknowledged") lit.delete(id)
}

export function createAlarms() {
  let lit: ReadonlyMap<AlarmId, Alarm> = new Map()
  // The alarms whose condition stands now
  let standing: ReadonlySet<AlarmId> = new Set()

  return {
    // Returns the alarms that are new because of this update
    update: (conditions: AlarmConditions): Alarm[] => {
      // Most steps change nothing
      if (ALARMS.every(({ id }) => (conditions[id] !== false) === standing.has(id))) return []
      const next = new Map(lit)
      const on = new Set<AlarmId>()
      const came: Alarm[] = []
      for (const { id } of ALARMS) {
        const condition = conditions[id]
        if (condition !== false) {
          on.add(id)
          if (standing.has(id)) continue
          const raised = raise(id, condition)
          next.set(id, raised)
          came.push(raised)
        } else if (standing.has(id)) clear(next, id)
      }
      lit = next
      standing = on
      return came
    },
    // Whether the condition of the alarm stood at the last update, acknowledged or not
    standing: (id: AlarmId): boolean => standing.has(id),
    // Returns whether anything was waiting to be acknowledged
    acknowledge: (): boolean => {
      const waiting = [...lit.values()].filter(({ state }) => state !== "acknowledged")
      const next = new Map(lit)
      for (const alarm of waiting) {
        if (standing.has(alarm.id)) next.set(alarm.id, { ...alarm, state: "acknowledged" })
        else next.delete(alarm.id)
      }
      lit = next
      return waiting.length > 0
    },
    // The lit alarms, in the order of ALARMS
    lit: (): Alarm[] => ALARMS.flatMap(({ id }) => lit.get(id) ?? []),
  }
}

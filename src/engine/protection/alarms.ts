/**
 * The alarm life cycle (ADR 0007): off, new, acknowledged, and cleared before it was acknowledged. A later alarm
 * is added as an entry in ALARMS with its condition in protection.ts.
 */

import { VALVE_ALARM } from "../alarms.ts"

export const ALARMS = [
  { id: "scram", name: "Scram" },
  { id: "short-period", name: "Short period, withdrawal blocked" },
  { id: "coolant-cold", name: "Coolant cold, withdrawal blocked" },
  { id: "margin-low", name: "Margin to boiling low" },
  { id: "pressure-low", name: "Pressurizer pressure low" },
  { id: "pressure-high", name: "Pressurizer pressure high" },
  { id: VALVE_ALARM, name: "Relief or safety valve open" },
  { id: "flow-low", name: "Coolant flow low" },
  { id: "power-high", name: "Power high" },
] as const

export type AlarmId = (typeof ALARMS)[number]["id"]

export type AlarmState = "new" | "acknowledged" | "cleared"

export type Alarm = {
  readonly id: AlarmId
  readonly state: AlarmState
  // What set it off, where the name does not say: the first cause of a scram
  readonly cause?: string
}

// An alarm whose condition stands is on; its cause is optional
export type AlarmConditions = Readonly<Record<AlarmId, { readonly cause?: string } | boolean>>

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
        const alarm = next.get(id)
        if (condition !== false) {
          on.add(id)
          if (standing.has(id)) continue
          const cause = condition === true ? undefined : condition.cause
          const raised: Alarm = { id, state: "new", ...(cause === undefined ? {} : { cause }) }
          next.set(id, raised)
          came.push(raised)
        } else if (standing.has(id) && alarm !== undefined) {
          if (alarm.state === "new") next.set(id, { ...alarm, state: "cleared" })
          else if (alarm.state === "acknowledged") next.delete(id)
        }
      }
      lit = next
      standing = on
      return came
    },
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

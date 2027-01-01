/**
 * The oil of the turbine (ADR 0020, 0021): the lube oil, which supplies the bearings and the control oil of the valves,
 * and the jacking oil, which lifts the rotor at low speed. Two pumps feed the one lube oil pressure: the motor pump with
 * its switch of OFF, STANDBY and ON, and the shaft oil pump on the rotor, which has no control. On standby the motor pump
 * starts as the pressure falls, and then runs until the operator switches it, so its switch and whether it runs are two
 * things. Each pressure runs up and down in a fixed time: it is a reading and no calculation. The jacking oil pump needs
 * lube oil pressure, which is a protection: without it the switch is off. At speed it stops with its switch left on.
 */
import { approach } from "./approach.ts"
import { jackingOilLacksLubeOil } from "./protection/limits.ts"

// bar gauge on the bearings and bar of the lift oil
const LUBE_OIL_PRESSURE = 1.1 // (A)
const JACKING_OIL_PRESSURE = 90 // (A)
// Seconds from nothing to the full pressure and back. The jacking oil pump pushes a fixed volume, so its oil is quick
const LUBE_OIL_SECONDS = { up: 5, down: 10 } // (A)
const JACKING_OIL_SECONDS = { up: 3, down: 3 } // (A)
// bar gauge below which the motor pump starts from standby
const STANDBY_BELOW = 0.8 // (A)
// rpm from which the shaft oil pump gives the full pressure
const SHAFT_PUMP_FROM = 2700 // (A)
// rpm above which the jacking oil pump stops, and below which it starts again: a little apart, so that it cannot flutter
const JACKING_STOPS_ABOVE = 600 // (A)
const JACKING_STARTS_BELOW = 595 // (A)

export type LubeOilSwitch = "off" | "standby" | "on"

export type TurbineOilStart = { readonly lubeOilSwitch: LubeOilSwitch; readonly jackingOilPump: boolean }

export type TurbineOilReadout = TurbineOilStart & {
  // Whether the motor pump runs: on, or started from standby
  readonly lubeOilPump: boolean
  // Whether the jacking oil pump runs: switched on and the rotor not too fast
  readonly jackingOilPumpRunning: boolean
  // bar
  readonly lubeOilPressure: number
  readonly jackingOilPressure: number
}

type Record = (text: string) => void

// The motor lube oil pump and the pressure it shares with the shaft oil pump
function createLubeOil(initial: LubeOilSwitch, shaftSupplies: boolean, record: Record) {
  let position = initial
  // Started from standby
  let started = false
  const running = () => position === "on" || started
  let pressure = running() || shaftSupplies ? LUBE_OIL_PRESSURE : 0

  // The pressure after this time, with the shaft oil pump supplying or not
  const after = (seconds: number, shaft: boolean) => {
    const target = shaft || running() ? LUBE_OIL_PRESSURE : 0
    const time = target > pressure ? LUBE_OIL_SECONDS.up : LUBE_OIL_SECONDS.down
    return approach(pressure, target, (LUBE_OIL_PRESSURE / time) * seconds)
  }

  return {
    switch: (next: LubeOilSwitch): null => {
      // Choosing the position it is in leaves a pump started from standby running
      if (next === position) return null
      position = next
      started = false
      record(`Lube oil pump switched to ${next.toUpperCase()}`)
      return null
    },
    // The standby pump starts in the step that would take the pressure below its setpoint, so it never gets there
    step: (seconds: number, rotorSpeed: number): void => {
      const shaft = rotorSpeed >= SHAFT_PUMP_FROM
      if (position === "standby" && !started && after(seconds, shaft) < STANDBY_BELOW) {
        started = true
        record("Lube oil pump started from standby")
      }
      pressure = after(seconds, shaft)
    },
    pressure: () => pressure,
    readout: () => ({ lubeOilSwitch: position, lubeOilPump: running(), lubeOilPressure: pressure }),
  }
}

// The jacking oil pump, which reads the lube oil pressure
function createJackingOil(start: boolean, turningFast: boolean, lubePressure: () => number, record: Record) {
  let on = start
  // Stopped for the speed of the rotor, whatever the switch says
  let fast = turningFast
  const running = () => on && !fast
  let pressure = running() ? JACKING_OIL_PRESSURE : 0

  const followSpeed = (rotorSpeed: number) => {
    const next = rotorSpeed > (fast ? JACKING_STARTS_BELOW : JACKING_STOPS_ABOVE)
    if (next === fast) return
    fast = next
    if (!on) return
    const what = fast ? "stopped: rotor above" : "started: rotor below"
    record(`Jacking oil pump ${what} ${JACKING_STOPS_ABOVE} rpm`)
  }

  const started = () =>
    fast
      ? `Jacking oil pump switched ON: stopped above ${JACKING_STOPS_ABOVE} rpm`
      : "Started jacking oil pump"

  return {
    // Answers with a refusal reason, or null when accepted
    switch: (next: boolean): string | null => {
      if (next === on) return null
      if (next && jackingOilLacksLubeOil(lubePressure()))
        return "Jacking oil pump start refused: lube oil pressure too low"
      on = next
      record(on ? started() : "Stopped jacking oil pump")
      return null
    },
    step: (seconds: number, rotorSpeed: number): void => {
      if (on && jackingOilLacksLubeOil(lubePressure())) {
        on = false
        record("Jacking oil pump stopped: lube oil pressure too low")
      }
      followSpeed(rotorSpeed)
      const time = running() ? JACKING_OIL_SECONDS.up : JACKING_OIL_SECONDS.down
      const target = running() ? JACKING_OIL_PRESSURE : 0
      pressure = approach(pressure, target, (JACKING_OIL_PRESSURE / time) * seconds)
    },
    readout: () => ({ jackingOilPump: on, jackingOilPumpRunning: running(), jackingOilPressure: pressure }),
  }
}

// Takes the switches at the start, where it logs what was switched, and the rpm of the rotor at the start
export function createTurbineOil(start: TurbineOilStart, record: Record = () => undefined, rotorSpeed = 0) {
  const lube = createLubeOil(start.lubeOilSwitch, rotorSpeed >= SHAFT_PUMP_FROM, record)
  const jacking = createJackingOil(
    start.jackingOilPump,
    rotorSpeed > JACKING_STOPS_ABOVE,
    lube.pressure,
    record,
  )
  return {
    switchLubeOilPump: lube.switch,
    switchJackingOilPump: jacking.switch,
    step: (seconds: number, rotorSpeed: number): void => {
      lube.step(seconds, rotorSpeed)
      jacking.step(seconds, rotorSpeed)
    },
    readout: (): TurbineOilReadout => ({ ...lube.readout(), ...jacking.readout() }),
  }
}

/**
 * The turning gear of the rotor (ADR 0020, 0021). The gear needs bearing oil and lift oil: without them a start is
 * refused, and a gear that is engaged, or has to engage, is stopped, which is a protection that puts the switch back to
 * off. It brings the rotor up to its speed and lets go, with its switch left on, when steam drives the rotor faster; it
 * engages again when the rotor has come to rest. The rotor runs down when nothing drives it. The operator cannot stop
 * the gear while gland steam is on the rotor.
 */
import { turningGearOilMissing } from "./protection/limits.ts"
import type { Rotor } from "./rotor.ts"

// rpm the gear turns the rotor at, and the speed above which it does not engage
export const GEAR_SPEED = 5 // (A)
const ENGAGES_UP_TO = 100 // (A)
// Seconds the gear takes to bring the rotor from rest to its speed
const RUN_UP_SECONDS = 10 // (A)

// bar, both
type Oil = { readonly lubeOilPressure: number; readonly jackingOilPressure: number }

// What the gear reads of the plant: its oil, and whether the gland steam valve is open
type Plant = Oil & { readonly glandSteam: boolean }

export type TurningGearReadout = {
  // What the switch asks for
  readonly turningGear: boolean
  // Whether the gear turns the rotor
  readonly turningGearEngaged: boolean
  // rpm
  readonly rotorSpeed: number
}

// Answers why the gear does not start, or null when it may
export function turningGearRefusal(oil: Oil, rotorSpeed: number): string | null {
  const missing = turningGearOilMissing(oil)
  if (missing !== null) return `Turning gear start refused: ${missing}`
  if (rotorSpeed > ENGAGES_UP_TO) return `Turning gear start refused: rotor above ${ENGAGES_UP_TO} rpm`
  return null
}

// Takes whether the gear is on at the start, its rotor, the plant as it is by now, and where it logs what was switched
export function createTurningGear(
  start: { readonly turningGear: boolean },
  rotor: Rotor,
  plant: () => Plant,
  record: (text: string) => void = () => undefined,
) {
  let on = start.turningGear
  // At speed it has let go, with its switch on
  let engaged = on && rotor.speed() <= GEAR_SPEED
  // A protection stopped the gear, and it has not been switched on since
  let tripped = false
  // Why the operator may not switch the gear over, or null
  const refusal = (next: boolean): string | null => {
    if (next) return turningGearRefusal(plant(), rotor.speed())
    return plant().glandSteam ? "Turning gear stop refused: gland steam open" : null
  }
  // Whether it turns the rotor or has to, for which it needs its oil
  const needed = () => on && (engaged || rotor.speed() === 0)
  const drive = (seconds: number, work: number) =>
    rotor.drive(GEAR_SPEED, (GEAR_SPEED / RUN_UP_SECONDS) * seconds, work)
  // At rest it engages at once, unless its oil is gone: then the protection has it next
  const engageAtRest = (seconds: number) => {
    if (!needed() || turningGearOilMissing(plant()) !== null) return
    engaged = true
    drive(seconds, 0)
  }
  return {
    // Answers with a refusal reason, or null when accepted
    switch: (next: boolean): string | null => {
      if (next === on) return null
      const reason = refusal(next)
      if (reason !== null) return reason
      on = next
      engaged = on && rotor.speed() <= GEAR_SPEED
      if (on) tripped = false
      record(`${on ? "Started" : "Stopped"} turning gear`)
      return null
    },
    // Stops the gear once an oil pressure that it needs has fallen too low
    protect: (): void => {
      const missing = turningGearOilMissing(plant())
      if (!needed() || missing === null) return
      on = false
      engaged = false
      tripped = true
      record(`Turning gear stopped: ${missing}`)
    },
    // Moves the rotor for one step, with these MW of steam on the turbine
    step: (seconds: number, power = 0): void => {
      engaged = engaged && rotor.pushed(seconds, power) <= GEAR_SPEED
      if (engaged) return drive(seconds, power * seconds)
      rotor.run(seconds, power)
      if (rotor.speed() === 0) engageAtRest(seconds)
    },
    tripped: (): boolean => tripped,
    readout: (): TurningGearReadout => ({
      turningGear: on,
      turningGearEngaged: engaged,
      rotorSpeed: rotor.speed(),
    }),
  }
}

/**
 * The turning gear and the rotor it turns (ADR 0020). The gear needs bearing oil and lift oil: without them a start is
 * refused, and a running gear is stopped, which is a protection that puts the switch back to off. The gear brings
 * the rotor up to its speed, and the rotor runs down when the gear stops. The operator cannot stop it while gland
 * steam is on the rotor.
 */
import { approach } from "./approach.ts"
import { turningGearOilMissing } from "./protection/limits.ts"

// rpm the gear turns the rotor at, and the speed above which it does not engage
const GEAR_SPEED = 5 // (A)
const ENGAGES_UP_TO = 100 // (A)
// Seconds the gear takes to bring the rotor from rest to its speed
const RUN_UP_SECONDS = 10 // (A)
// Seconds the rotor takes to come to rest from the gear speed, so that a loss of oil is warned of on a turning rotor
const RUN_DOWN_SECONDS = 30 // (A)

// bar, both
type Oil = { readonly lubeOilPressure: number; readonly jackingOilPressure: number }

// What the gear reads of the plant: its oil, and whether the gland steam valve is open
type Plant = Oil & { readonly glandSteam: boolean }

export type TurningGearReadout = {
  readonly turningGear: boolean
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

// Takes whether the gear is on at the start, the plant as it is by now, and where it logs what was switched
export function createTurningGear(
  start: { readonly turningGear: boolean },
  plant: () => Plant,
  record: (text: string) => void = () => undefined,
) {
  let on = start.turningGear
  let speed = on ? GEAR_SPEED : 0
  // A protection stopped the gear, and it has not been switched on since
  let tripped = false
  // Why the operator may not switch the gear over, or null
  const refusal = (next: boolean): string | null => {
    if (next) return turningGearRefusal(plant(), speed)
    return plant().glandSteam ? "Turning gear stop refused: gland steam open" : null
  }
  return {
    // Answers with a refusal reason, or null when accepted
    switch: (next: boolean): string | null => {
      if (next === on) return null
      const reason = refusal(next)
      if (reason !== null) return reason
      on = next
      if (on) tripped = false
      record(`${on ? "Started" : "Stopped"} turning gear`)
      return null
    },
    // Stops the gear once an oil pressure has fallen too low
    protect: (): void => {
      const missing = turningGearOilMissing(plant())
      if (!on || missing === null) return
      on = false
      tripped = true
      record(`Turning gear stopped: ${missing}`)
    },
    step: (seconds: number): void => {
      const rate = GEAR_SPEED / (on ? RUN_UP_SECONDS : RUN_DOWN_SECONDS)
      speed = approach(speed, on ? GEAR_SPEED : 0, rate * seconds)
    },
    tripped: (): boolean => tripped,
    readout: (): TurningGearReadout => ({ turningGear: on, rotorSpeed: speed }),
  }
}

/**
 * The rotor of the turbine (ADR 0021): its speed, which follows from the energy in it. Steam adds to that energy, and
 * windage and the friction of the bearings take from it. The turning gear drives it up to its own speed; above that the
 * losses of the rotor are paid by the steam or out of its own speed. The energy that the rotor holds and what it has
 * lost are counted from the start, so that with what the grid has taken they add up to the work of the steam. Locked to
 * the grid the rotor keeps its rated speed: the grid takes what the steam gives beyond the losses (ADR 0022).
 */
import { approach } from "./approach.ts"

// rpm
export const RATED_SPEED = 3000
// MJ at the rated speed
const RATED_ENERGY = 6000 // (A)
// MW of windage at the rated speed, as the cube of the speed below it
const WINDAGE = 17.3 // (A)
// rpm up to which there is no windage to speak of, so that the friction alone runs the rotor down from the turning gear
const NO_WINDAGE = 5 // (A)
// rpm each second that the friction of the bearings takes, at every speed
const FRICTION = 1 / 6 // (A)

// MJ in the rotor at this speed
export const rotorEnergyAt = (speed: number) => RATED_ENERGY * (speed / RATED_SPEED) ** 2

const windageAt = (speed: number) => (speed > NO_WINDAGE ? WINDAGE * (speed / RATED_SPEED) ** 3 : 0)

// MW of windage and friction at this speed
export const rotorLossesAt = (speed: number) =>
  windageAt(speed) + (2 * RATED_ENERGY * speed * FRICTION) / RATED_SPEED ** 2

// rpm each second by which those losses slow the rotor
const slowing = (speed: number) => {
  if (speed <= NO_WINDAGE) return FRICTION
  return FRICTION + (windageAt(speed) * RATED_SPEED ** 2) / (2 * RATED_ENERGY * speed)
}

// The speed after these MJ of work
const spunUp = (speed: number, work: number) =>
  Math.sqrt(speed ** 2 + (work * RATED_SPEED ** 2) / RATED_ENERGY)

export type RotorEnergy = {
  // MJ since the start: the change of what the rotor holds, and windage and friction
  readonly stored: number
  readonly losses: number
}

// Takes the rpm at the start, and whether the grid holds it there
export function createRotor(start: number, onGrid = false) {
  let speed = start
  let stored = 0
  let losses = 0
  let locked = onGrid
  let grid = 0
  const move = (next: number, work: number) => {
    const held = rotorEnergyAt(next) - rotorEnergyAt(speed)
    stored += held
    losses += work - held
    speed = next
  }
  return {
    speed: (): number => speed,
    // What brings the rotor to the rated speed comes from the grid
    lock: (): void => {
      const held = rotorEnergyAt(RATED_SPEED) - rotorEnergyAt(speed)
      locked = true
      grid -= held
      stored += held
      speed = RATED_SPEED
    },
    unlock: (): void => {
      locked = false
    },
    // MJ since the start that the rotor has given to the grid
    toGrid: (): number => grid,
    // The speed that these MW of steam would bring the rotor to in this time, without any losses
    pushed: (seconds: number, power: number): number => (locked ? speed : spunUp(speed, power * seconds)),
    // Left to the steam in MW and its own losses
    run: (seconds: number, power: number): void => {
      if (locked) {
        const lost = rotorLossesAt(speed) * seconds
        losses += lost
        grid += power * seconds - lost
        return
      }
      const spun = spunUp(speed, power * seconds)
      move(Math.max(spun - slowing(spun) * seconds, 0), power * seconds)
    },
    // Taken towards a speed by the turning gear, whose motor gives what the steam does not and is not counted
    drive: (target: number, most: number, work: number): void => {
      speed = approach(speed, target, most)
      losses += work
    },
    energy: (): RotorEnergy => ({ stored, losses }),
  }
}

export type Rotor = ReturnType<typeof createRotor>

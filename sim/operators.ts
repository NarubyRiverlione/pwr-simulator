/**
 * The scripted operators of the named scenarios. They keep nothing of their own and go by the snapshot alone, as the
 * runner replays a scenario at every playback speed.
 */
import type { Command, CommandResult, Snapshot } from "../src/engine/index.ts"

export type Send = (command: Command) => CommandResult
export type Operate = (snapshot: Snapshot, send: Send) => void

const STARTUP = ["intermediate-range", "power-range-low"] as const
const SHUTDOWN = ["SA", "SB", "SC", "SD", "SE"] as const

// Percent power at which the operator stops and holds the reactor critical, as in the critical preset
export const HOLD_POWER = 0.001

function lever(snapshot: Snapshot, send: Send, wanted: "in" | "out" | null) {
  if (wanted === null) {
    if (snapshot.lever !== null) send({ type: "releaseRods" })
  } else if (snapshot.lever !== wanted) send({ type: "moveRods", direction: wanted })
}

function select(snapshot: Snapshot, send: Send, selection: string) {
  if (snapshot.rodSelection !== selection) send({ type: "selectRods", selection })
}

const rising = ({ period }: Snapshot) => period !== null && period > 0 && period < 100

// Shutdown banks first, then the sequence towards a small positive reactivity, block the source range, level off
export const approach: Operate = (snapshot, send) => {
  if (snapshot.blockableScrams.includes("source-range") && !snapshot.blockedScrams.includes("source-range"))
    send({ type: "blockScram", scram: "source-range", on: true })
  const bank = SHUTDOWN.find((name) => snapshot.rods[name].some((percent) => percent < 100))
  select(snapshot, send, bank ?? "sequence")
  // pcm the operator aims for: a little above critical to climb, critical once high enough
  const target = snapshot.power < HOLD_POWER ? 40 : 0
  // Close to critical the operator waits while the period is short, long before the block at 30 s
  const waiting = snapshot.reactivity > -300 && rising(snapshot)
  if (bank !== undefined || (snapshot.reactivity < target - 10 && !waiting)) lever(snapshot, send, "out")
  else if (snapshot.reactivity > target + 10) lever(snapshot, send, "in")
  else lever(snapshot, send, null)
}

// Raises to full power with the startup scrams blocked and holds it there, trimming as the decay heat builds up
export const raise: Operate = (snapshot, send) => {
  for (const scram of STARTUP)
    if (snapshot.blockableScrams.includes(scram) && !snapshot.blockedScrams.includes(scram))
      send({ type: "blockScram", scram, on: true })
  select(snapshot, send, "sequence")
  // pcm the operator aims for: three per percent still to go, at most 40
  const target = Math.min(3 * (100 - snapshot.power), 40)
  if (snapshot.reactivity < target - 1 && snapshot.power < 99.5 && !rising(snapshot))
    lever(snapshot, send, "out")
  else if (snapshot.reactivity > target + 5 || snapshot.power > 100.5) lever(snapshot, send, "in")
  else lever(snapshot, send, null)
}

// Full power until the manual scram; resets once the rods are in and, after the wait, goes back to critical
export const scramAndRestart =
  (scramAt: number, restartAfter: number): Operate =>
  (snapshot, send) => {
    const time = Math.round(snapshot.plantTime)
    if (time < scramAt) raise(snapshot, send)
    else if (time === scramAt) send({ type: "scram" })
    else if (snapshot.scram !== null) {
      if (Object.values(snapshot.rods).every((groups) => groups.every((percent) => percent === 0)))
        send({ type: "resetScram" })
    } else if (time >= scramAt + restartAfter) approach(snapshot, send)
  }

// Starts the pumps one by one, then takes residual heat removal out and lets pump heat do the rest
export const heatUp: Operate = (snapshot, send) => {
  const stopped = snapshot.pumps.indexOf(false)
  if (stopped >= 0) send({ type: "switchPump", pump: stopped, on: true })
  else if (snapshot.residualHeatRemoval) send({ type: "switchResidualHeatRemoval", on: false })
}

export const withdrawCold: Operate = (snapshot, send) => {
  if (snapshot.plantTime === 1) send({ type: "selectRods", selection: "SA" })
  if (snapshot.plantTime === 2) send({ type: "moveRods", direction: "out" })
}

// Never lets the lever go; once scrammed it only resets, and after that does nothing more
export const withdrawContinuously: Operate = (snapshot, send) => {
  if (snapshot.scram !== null) {
    if (snapshot.lever === null && snapshot.rods.SA[0] === 0) send({ type: "resetScram" })
    return
  }
  if (snapshot.log.some((entry) => entry.kind === "scram")) return
  // The lever is moved on to the next rods once a bank is out
  const bank = SHUTDOWN.find((name) => (snapshot.rods[name][0] as number) < 100)
  select(snapshot, send, bank ?? "sequence")
  if (snapshot.lever === null) send({ type: "moveRods", direction: "out" })
}

export const swapPreset: Operate = (snapshot, send) => {
  if (snapshot.preset === "cold-shutdown" && snapshot.plantTime === 300)
    send({ type: "loadPreset", preset: "hot-standby" })
}

// Switches pressure control off, and after an hour tries a pump and switches it on again
export const loseAndRestorePressureControl: Operate = (snapshot, send) => {
  if (snapshot.plantTime === 0) send({ type: "switchPressureControl", on: false })
  if (snapshot.plantTime === 3600) {
    send({ type: "switchPump", pump: 0, on: true })
    send({ type: "switchPressureControl", on: true })
  }
}

export const startPumps: Operate = (snapshot, send) => {
  if (snapshot.plantTime === 1800)
    for (const pump of [0, 1, 2, 3]) send({ type: "switchPump", pump, on: true })
}

// Raises power as in the golden path, then stops pump 1 and only watches
export const losePump =
  (lostAt: number): Operate =>
  (snapshot, send) => {
    if (snapshot.plantTime < lostAt) raise(snapshot, send)
    else if (snapshot.plantTime === lostAt) {
      send({ type: "releaseRods" })
      send({ type: "switchPump", pump: 0, on: false })
    }
  }

export const RHR_REFUSED = "Residual heat removal refused: coolant not below 177 °C"

// Heats up on pump heat and tries residual heat removal as soon as the blocked lamp lights
export const tryResidualHeatRemovalTooHot: Operate = (snapshot, send) => {
  if (snapshot.plantTime === 0) {
    for (const pump of [0, 1, 2, 3]) send({ type: "switchPump", pump, on: true })
    send({ type: "switchResidualHeatRemoval", on: false })
  } else if (snapshot.residualHeatRemovalBlocked && !snapshot.status.includes(RHR_REFUSED))
    send({ type: "switchResidualHeatRemoval", on: true })
}

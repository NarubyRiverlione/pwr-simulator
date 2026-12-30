import { describe, expect, it } from "vitest"
import { runHolding } from "../../sim/operators.ts"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { PRESETS } from "./presets.ts"
import { backupOutput, pressureSetpoint, proportionalOutput, sprayOutput } from "./pressureControl.ts"
import { createPressurizer, levelSetpoint } from "./pressurizer.ts"
import type { PressurizerInput } from "./pressurizer.ts"
import { createPrimaryLoop } from "./primary.ts"

const HOT: PressurizerInput = {
  control: false,
  pumpRunning: true,
  setpoint: 155,
  coolant: 292,
  hotLeg: 292,
  coldLeg: 292,
  expansion: 0,
}

// A pressurizer on its own, stepped with the same input for some seconds
function vessel(pressure = 155) {
  const pressurizer = createPressurizer(pressure, HOT.coolant)
  const energy = { added: 0, removed: 0, stored: 0 }
  return {
    energy,
    run: (seconds: number, input: Partial<PressurizerInput> = {}) => {
      for (let i = 0; i < seconds * 10; i++) {
        const step = pressurizer.step({ ...HOT, ...input }, 0.1)
        energy.added += step.added
        energy.removed += step.removed
        energy.stored += step.stored
      }
      return pressurizer.readout()
    },
    read: pressurizer.readout,
  }
}

const run = (engine: Engine, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) engine.step()
  return engine.snapshot()
}

describe("pressure programme and control", () => {
  it("holds 26 bar up to 177 °C and then rises to 155 bar at working temperature", () => {
    expect([50, 177, 234, 291, 320].map(pressureSetpoint)).toEqual([26, 26, 90.5, 155, 155])
  })

  it("works the heaters and spray by their offsets from the setpoint", () => {
    for (const [error, output] of [
      [-0.9, 1],
      [0.1, 0.5],
      [1.1, 0],
    ] as const)
      expect(proportionalOutput(error)).toBeCloseTo(output, 9)
    for (const [error, output] of [
      [1.8, 0],
      [3.55, 0.5],
      [5.3, 1],
    ] as const)
      expect(sprayOutput(error)).toBeCloseTo(output, 9)
    expect(backupOutput(-1.6, false)).toBe(true)
    // Between its two pressures it stays as it was
    expect([backupOutput(-1.3, true), backupOutput(-1.3, false)]).toEqual([true, false])
    expect(backupOutput(-1.1, true)).toBe(false)
  })

  it.each([26, 90, 155])("stays at %i bar with control on", (pressure) => {
    const snapshot = vessel(pressure).run(3600, { control: true, setpoint: pressure })
    expect(snapshot.pressure).toBeCloseTo(pressure, 3)
    expect(snapshot.heaters).toBeCloseTo(227.7, 1)
  })

  it("recovers a low pressure with the backup heaters as well", () => {
    const { run } = vessel(150)
    expect(run(1, { control: true }).heaters).toBeCloseTo(1794, 6)
    expect(run(3 * 3600, { control: true }).pressure).toBeCloseTo(155, 1)
  })

  it("sprays a high pressure down", () => {
    const { run, energy } = vessel(161)
    expect(run(1, { control: true }).spray).toBeCloseTo(100, 6)
    const after = run(600, { control: true })
    expect(after.pressure).toBeLessThan(157)
    expect(after.pressure).toBeGreaterThan(154)
    expect(energy.added - energy.removed).toBeCloseTo(energy.stored, 2)
  })

  it("does not spray without a running pump", () => {
    const snapshot = vessel(161).run(1, { control: true, pumpRunning: false })
    expect(snapshot.spray).toBe(0)
    expect(snapshot.pressure).toBeCloseTo(161, 0)
  })

  it("sags from its heat loss with control off", () => {
    const snapshot = vessel().run(3600)
    expect(snapshot).toMatchObject({ heaters: 0, spray: 0 })
    expect(snapshot.pressure).toBeLessThan(150)
    expect(snapshot.pressure).toBeGreaterThan(120)
  })
})

describe("surge and level", () => {
  it("spikes on an insurge and falls on an outsurge", () => {
    expect(vessel().run(100, { expansion: 10 }).pressure).toBeGreaterThan(157)
    expect(vessel().run(100, { expansion: -10 }).pressure).toBeLessThan(153)
  })

  it("works a level error off by itself", () => {
    const { run } = vessel()
    const surged = run(100, { control: true, expansion: 10 })
    expect(surged.pressurizerLevel).toBeGreaterThan(27)
    expect(run(3600, { control: true }).pressurizerLevel).toBeCloseTo(25, 0)
  })

  it("follows a level that rises with the coolant temperature", () => {
    expect([50, 292, 300.5, 309].map(levelSetpoint)).toEqual([25, 25, 42.5, 60])
  })

  it("never fills or empties completely", () => {
    expect(vessel().run(600, { expansion: 200 }).pressurizerLevel).toBeCloseTo(98, 0)
    expect(vessel().run(600, { expansion: -200 }).pressurizerLevel).toBeCloseTo(2, 0)
  })
})

describe("pressurizer relief and safety valves", () => {
  it.each([
    [161.9, false, false],
    [162.1, true, false],
    [172.5, true, true],
  ])("at %d bar", (pressure, relief, safety) => {
    expect(vessel(pressure).run(0.1)).toMatchObject({
      pressurizerReliefValvesOpen: relief,
      pressurizerSafetyValvesOpen: safety,
    })
  })

  it.each([163, 175])("open by themselves at %d bar without control, then close", (pressure) => {
    const { run, energy } = vessel(pressure)
    const after = run(120)
    expect(after).toMatchObject({ pressurizerReliefValvesOpen: false, pressurizerSafetyValvesOpen: false })
    // The water flashes back some of the pressure after the valves close
    expect(after.pressure).toBeLessThan(162)
    expect(after.pressure).toBeGreaterThan(140)
    // The steam they let out is counted
    expect(energy.removed).toBeGreaterThan(100)
    expect(energy.added - energy.removed).toBeCloseTo(energy.stored, 2)
  })

  it("raise an alarm only while open", () => {
    const loop = createPrimaryLoop({ ...PRESETS["hot-standby"], pressure: 163 })
    expect(loop.pressurizerValveOpen()).toBe(false)
    loop.step(0.1, 0)
    expect(loop.readout()).toMatchObject({ pressurizerReliefValvesOpen: true })
    expect(loop.pressurizerValveOpen()).toBe(true)
    for (let i = 0; i < 600; i++) loop.step(0.1, 0)
    expect(loop.readout()).toMatchObject({ pressurizerReliefValvesOpen: false })
    expect(loop.pressurizerValveOpen()).toBe(false)
  })
})

describe("pressurizer in the plant", () => {
  const heatUp = (engine: Engine) => {
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchPump", pump, on: true })
    for (const pump of [0, 1, 2, 3]) engine.send({ type: "switchCoolingWaterPump", pump, on: true })
    for (const pump of [0, 1, 2]) engine.send({ type: "switchVacuumPump", pump, position: "on" })
    engine.send({ type: "switchCondensatePump", pump: 0, on: true })
    engine.send({ type: "switchResidualHeatRemoval", on: false })
    engine.send({ type: "switchIsolationValves", open: true })
    engine.send({ type: "switchLubeOilPump", position: "on" })
    // The jacking oil pump once the lube oil is up to pressure
    for (let step = 0; step < 20; step++) engine.step()
    engine.send({ type: "switchJackingOilPump", on: true })
    // The gear once the oil is up to pressure
    for (let step = 0; step < 50; step++) engine.step()
    engine.send({ type: "switchTurningGear", on: true })
  }

  it("rises in pressure as the warming coolant expands into it", () => {
    const [warming, resting] = [createEngine(), createEngine()]
    for (const engine of [warming, resting]) engine.send({ type: "switchPressureControl", on: false })
    heatUp(warming)
    expect(run(warming, 600).pressure).toBeGreaterThan(run(resting, 600).pressure + 0.1)
  })

  it("follows the programme through a heat-up without lifting a valve", () => {
    const engine = createEngine()
    heatUp(engine)
    for (let half = 0; half < 30; half++) {
      const snapshot = runHolding(engine, 1800)
      // The glands are sealed once there is steam for it
      if (snapshot.steamPressure >= 8) engine.send({ type: "switchGlandSteam", open: true })
      expect(Math.abs(snapshot.pressure - snapshot.pressureSetpoint)).toBeLessThan(3)
      expect(snapshot.alarms).toEqual([])
    }
    expect(engine.snapshot().pressureSetpoint).toBe(155)
    expect(engine.snapshot().pressure).toBeCloseTo(155, 0)
  }, 120_000)

  // Hot standby at a high pressure, with these pumps switched on
  const highPressure = (pressure: number, on: readonly number[]) => {
    const preset = PRESETS["hot-standby"]
    const loop = createPrimaryLoop({ ...preset, pressure, pumps: preset.pumps.map((_, i) => on.includes(i)) })
    loop.step(0.1, 0)
    return loop
  }

  it.each([0, 1, 2, 3])("sprays with only pump %i running, until it stops", (pump) => {
    const loop = highPressure(161, [pump])
    expect(loop.readout().spray).toBeGreaterThan(90)
    loop.switchPump(pump, false)
    loop.step(0.1, 0)
    // The flow still coasts down, but a pump that is switched off gives no spray
    expect(loop.flow()).toBeGreaterThan(20)
    expect(loop.readout().spray).toBe(0)
  })

  it("leaves a high pressure to the pressurizer relief valve with all pumps off", () => {
    const loop = highPressure(163, [])
    expect(loop.readout()).toMatchObject({
      spray: 0,
      pressurizerReliefValvesOpen: true,
      pressurizerSafetyValvesOpen: false,
    })
    for (let i = 0; i < 600; i++) loop.step(0.1, 0)
    expect(loop.readout()).toMatchObject({ spray: 0, pressurizerReliefValvesOpen: false })
    expect(loop.pressure()).toBeLessThan(162)
  })

  it("logs pressure control only when it changes", () => {
    const engine = createEngine()
    for (const on of [true, false, false, true]) engine.send({ type: "switchPressureControl", on })
    expect(engine.snapshot().log.map((entry) => entry.text)).toEqual([
      "Pressure control off",
      "Pressure control on",
    ])
    expect(engine.snapshot().pressureControl).toBe(true)
  })

  it.each(["cold-shutdown", "hot-standby", "critical"] as const)("starts %s steady", (preset) => {
    const engine = createEngine(preset)
    const start = engine.snapshot()
    const later = run(engine, 600)
    expect(later.pressure).toBeCloseTo(start.pressure, 3)
    expect(later.pressurizerLevel).toBeCloseTo(25, 2)
  })
})

/**
 * The messages of the status LCD: their order, and the withdrawal blocks that stop every rod as one message.
 */
import { describe, expect, it } from "vitest"
import { createEngine } from "./engine.ts"
import type { Engine } from "./engine.ts"
import { COLD_BLOCK, PERIOD_BLOCK, SCRAM_BLOCK, SHUTDOWN_BLOCK, statusMessages } from "./rods/drive.ts"

const JOINED = "WITHDRAWAL BLOCKED: SCRAM NOT RESET, COOLANT BELOW 288 °C"

// Cold shutdown has no cooling water pump running
const BYPASS = "BYPASS SHUT OFF: CONDENSER NOT COOLED"

const pull = (engine: Engine) => {
  engine.send({ type: "selectRods", selection: "SA" })
  return engine.send({ type: "moveRods", direction: "out" })
}

const scrammedCold = () => {
  const engine = createEngine("cold-shutdown")
  engine.send({ type: "scram" })
  return engine
}

describe("status messages", () => {
  it("joins the blocks that stop every rod, and keeps the other blocks apart", () => {
    expect(scrammedCold().snapshot().status).toEqual([JOINED, SHUTDOWN_BLOCK, BYPASS])
  })

  it("puts a refusal first, four messages at the most", () => {
    const engine = scrammedCold()
    const refused = engine.send({ type: "switchTurningGear", on: true })
    if (refused.ok) throw new Error("Not refused")
    expect(engine.snapshot().status).toEqual([refused.reason, JOINED, SHUTDOWN_BLOCK, BYPASS])
  })

  it("does not repeat a refused rod movement whose cause stands in the joined message", () => {
    const engine = scrammedCold()
    expect(pull(engine)).toEqual({ ok: false, reason: SCRAM_BLOCK })
    expect(engine.snapshot().status).toEqual([JOINED, SHUTDOWN_BLOCK, BYPASS])
  })

  it("moves a refused block of the control banks to the front, once", () => {
    const engine = createEngine("hot-standby")
    engine.send({ type: "selectRods", selection: "A" })
    engine.send({ type: "moveRods", direction: "out" })
    expect(engine.snapshot().status).toEqual([SHUTDOWN_BLOCK])
  })

  it("names the three causes in the order scram, coolant, period", () => {
    const causes = [SCRAM_BLOCK, COLD_BLOCK, PERIOD_BLOCK]
    expect(statusMessages(PERIOD_BLOCK, causes, [])).toEqual([`${JOINED}, PERIOD SHORT`])
  })

  it("keeps a refused block that no longer stands", () => {
    expect(statusMessages(PERIOD_BLOCK, [COLD_BLOCK], [])).toEqual([PERIOD_BLOCK, COLD_BLOCK])
  })
})

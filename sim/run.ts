/**
 * Headless runner for one preset, without a screen.
 * Usage: pnpm sim [preset] [seconds]
 */
import type { PresetId } from "../src/engine/index.ts"
import { runScenario } from "./scenario.ts"

const [preset = "cold-shutdown", seconds = "60"] = process.argv.slice(2)

console.log(JSON.stringify(runScenario({ preset: preset as PresetId, seconds: Number(seconds) }).final))

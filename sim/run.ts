/**
 * Headless scenario runner: drives the engine through commands and steps, without a screen.
 * Usage: pnpm sim [seconds]
 */
import { runFor } from "./run-plant.ts"

console.log(JSON.stringify(runFor(Number(process.argv[2] ?? 60))))

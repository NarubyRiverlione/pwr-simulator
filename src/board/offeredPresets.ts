/**
 * The presets the board offers. The engine also has 100 % power, which is hidden until the turbine of epic 3
 * (ADR 0012).
 */
import { PRESET_NAMES } from "../engine/index.ts"
import type { PresetId } from "../engine/index.ts"

export const OFFERED_PRESETS = (Object.keys(PRESET_NAMES) as PresetId[]).filter((id) => id !== "power-100")

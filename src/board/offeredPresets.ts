/**
 * The presets the board offers: all that the engine has.
 */
import { PRESET_NAMES } from "../engine/index.ts"
import type { PresetId } from "../engine/index.ts"

export const OFFERED_PRESETS = Object.keys(PRESET_NAMES) as PresetId[]

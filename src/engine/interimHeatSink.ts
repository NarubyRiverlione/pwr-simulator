/**
 * Interim heat sink until the steam generator of issue #25, which replaces this file.
 * Without it the pump heat would make the hot standby and critical presets drift. It takes out the pump heat only
 * once the coolant is at its hot standby temperature, so it does nothing during a heat-up from cold shutdown.
 */

// °C, the coolant temperature of the hot presets
const HELD_TEMPERATURE = 292

// MW taken out
export function interimHeatSinkPower(pumpHeat: number, coolant: number): number {
  return coolant >= HELD_TEMPERATURE ? pumpHeat : 0
}

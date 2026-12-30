/**
 * The gland steam of the turbine (ADR 0020): a valve that lets main steam seal the shaft ends. The glands are sealed
 * with the valve open and enough steam pressure behind the main steam isolation valves;
 * else they are open and leak air into the condenser. The pressure is a
 * reading and no calculation. A stopped rotor shuts the valve, a protection, and it stays shut until it is opened.
 */

// bar absolute of the steam that reaches the valve from which the seals work
const SEALS_FROM = 8 // (A)
// mbar above the atmosphere at sealed glands
const GLAND_PRESSURE = 100 // (A)

export type GlandSteamReadout = {
  // Whether the valve is open
  readonly glandSteam: boolean
  // mbar above the atmosphere
  readonly glandSteamPressure: number
}

// What a start of the gland steam needs
type Needs = { readonly rotorSpeed: number; readonly condensatePumpRunning: boolean }

// Answers why the valve does not open, or null when it may
function refusal({ rotorSpeed, condensatePumpRunning }: Needs): string | null {
  if (rotorSpeed <= 0) return "Gland steam refused: rotor stopped"
  if (!condensatePumpRunning) return "Gland steam refused: no condensate pump running"
  return null
}

// Takes whether the valve is open at the start, and where it logs what was switched
export function createGlandSteam(
  start: { readonly glandSteam: boolean },
  record: (text: string) => void = () => undefined,
) {
  let open = start.glandSteam
  // The valve shut by itself, and has not been opened since
  let shutByItself = false
  // bar absolute of the steam that reaches the valve
  const sealed = (steamPressure: number) => open && steamPressure >= SEALS_FROM
  return {
    // Answers with a refusal reason, or null when accepted
    switch: (next: boolean, needs: Needs): string | null => {
      if (next === open) return null
      const reason = next ? refusal(needs) : null
      if (reason !== null) return reason
      open = next
      if (open) shutByItself = false
      record(`${open ? "Opened" : "Shut"} gland steam valve`)
      return null
    },
    // Shuts the valve on a stopped rotor
    protect: (rotorSpeed: number): void => {
      if (!open || rotorSpeed > 0) return
      open = false
      shutByItself = true
      record("Gland steam shut: rotor stopped")
    },
    open: (): boolean => open,
    sealed,
    // Whether the seals are lost without the operator having shut them
    lost: (steamPressure: number): boolean => shutByItself || (open && !sealed(steamPressure)),
    readout: (steamPressure: number): GlandSteamReadout => ({
      glandSteam: open,
      glandSteamPressure: sealed(steamPressure) ? GLAND_PRESSURE : 0,
    }),
  }
}

/**
 * The four main steam isolation valves, on one switch (ADR 0021). The steam relief and safety valves are before them;
 * the bypass, the turbine and the gland steam after them. They travel to what the switch asks. How far they are open is
 * the part of the steam that gets through; nothing closes them by itself.
 */

// Seconds from shut to open
const TRAVEL_TIME = 5

export type IsolationValvesReadout = {
  // What the switch asks for: open or shut
  readonly isolationValves: boolean
  // Percent open: between 0 and 100 while the valves travel
  readonly isolationValveOpening: number
}

// Takes whether they are open at the start, and where it logs what was switched
export function createIsolationValves(start: boolean, record: (text: string) => void = () => undefined) {
  let open = start
  // Seconds of travel from shut; counted, so that the ends are reached exactly
  let travelled = start ? TRAVEL_TIME : 0
  // 0 shut to 1 fully open
  const opening = () => travelled / TRAVEL_TIME
  return {
    switch: (next: boolean): void => {
      if (next === open) return
      open = next
      record(`${open ? "Opened" : "Shut"} main steam isolation valves`)
    },
    step: (dt: number): void => {
      const moved = travelled + (open ? dt : -dt)
      // Rounded to a microsecond, so that a travel in steps ends where it should
      travelled = Math.min(Math.max(Math.round(moved * 1e6) / 1e6, 0), TRAVEL_TIME)
    },
    switchedOpen: (): boolean => open,
    opening,
    readout: (): IsolationValvesReadout => ({
      isolationValves: open,
      isolationValveOpening: opening() * 100,
    }),
  }
}

/**
 * A set of like pumps that run at a fixed speed, such as the condensate pumps and the feed pumps (ADR 0015). What they can
 * pass together is the most that goes their way. They start and stop at once and can always be switched on; without water
 * in front of them they pass nothing.
 */

// Takes what one is called, the kg/s of one and which of them run at the start. Pumps are numbered from 0
export function createPumpSet(name: string, flow: number, start: readonly boolean[]) {
  const pumps = [...start]
  return {
    switchPump: (pump: number, on: boolean): string | null => {
      if (!(Number.isInteger(pump) && pump >= 0 && pump < start.length)) return `No ${name} ${pump + 1}`
      pumps[pump] = on
      return null
    },
    running: (pump: number) => pumps[pump] === true,
    // kg/s
    capacity: () => pumps.filter(Boolean).length * flow,
    states: (): readonly boolean[] => [...pumps],
  }
}

/**
 * A row for each pump of a set: its lamp and the buttons OFF and ON.
 */
import { Lamp } from "./Lamp.tsx"

export function PumpRows({
  name,
  pumps,
  switchPump,
}: {
  name: string
  pumps: readonly boolean[]
  switchPump: (pump: number, on: boolean) => void
}) {
  return pumps.map((running, pump) => (
    <div key={pump} role="group" aria-label={`Pump ${pump + 1}`} className="controls pump-row">
      <span>Pump {pump + 1}</span>
      <Lamp name={`${name} ${pump + 1} lamp`} lit={running} state={["Running", "Off"]} />
      <button type="button" onClick={() => switchPump(pump, false)}>
        OFF
      </button>
      <button type="button" onClick={() => switchPump(pump, true)}>
        ON
      </button>
    </div>
  ))
}

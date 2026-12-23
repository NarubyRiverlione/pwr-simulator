/**
 * The core display: a lit column per rod group with its position, and the next-group LCD across the middle.
 */
import { ROD_GROUPS } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"

// Never shows 100 % for rods that are not fully out
const shown = (percent: number) => (percent < 100 ? Math.min(99, Math.round(percent)) : 100)

export function CoreDisplay({ rods, nextGroup }: Pick<Snapshot, "rods" | "nextGroup">) {
  return (
    <section aria-label="Core display" className="core-display">
      {ROD_GROUPS.map(({ bank, group, name }) => {
        const percent = rods[bank][group] as number
        return (
          <div key={name} className="rod-column">
            <div>{name}</div>
            <div
              className="rod-slot"
              role="meter"
              aria-label={`${name} withdrawn`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={shown(percent)}
            >
              <div className="rod-lit" style={{ height: `${percent}%` }} />
            </div>
            <div>{shown(percent)} %</div>
          </div>
        )
      })}
      <output aria-label="Next group" className="lcd next-group-lcd">
        {nextGroup}
      </output>
    </section>
  )
}

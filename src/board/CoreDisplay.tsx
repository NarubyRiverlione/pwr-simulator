/**
 * The core display: the shutdown and control banks apart and in their own colour, with a segmented line per rod of
 * each rod group and the group's position. While a group moves, the next dash on each of its rods blinks.
 * In a narrow window the shutdown banks fold to a marker while every shutdown rod is fully out; the marker opens them
 * again. That is state of the board only, not of the engine.
 */
import { useState } from "react"
import { CLUSTERS, CONTROL_BANKS, ROD_GROUPS, SHUTDOWN_BANKS } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"
import { formatWithdrawn } from "./format.ts"
import { useWideScreen } from "./useWideScreen.ts"

const SECTIONS = [
  ["Shutdown banks", SHUTDOWN_BANKS, "shutdown-banks"],
  ["Control banks", CONTROL_BANKS, "control-banks"],
] as const

// A rod is a stack of dashes; the pitch matches .rod in styles/reactor.css
const DASHES = 40
const DASH_PITCH = 6

type Props = Pick<Snapshot, "rods" | "moving" | "movingOut">

export function CoreDisplay({ rods, moving, movingOut }: Props) {
  const wide = useWideScreen()
  const allOut = SHUTDOWN_BANKS.every((bank) => rods[bank].every((percent) => percent >= 100))
  const [opened, setOpened] = useState(false)
  // A rod going in ends the opening by hand, so the banks fold again once all are out
  if (opened && !allOut) setOpened(false)
  const foldable = !wide && allOut
  const folded = foldable && !opened
  return (
    <section aria-label="Core display" className="core-display">
      {SECTIONS.map(([title, banks, kind]) => (
        <div key={title} className={folded && banks === SHUTDOWN_BANKS ? `${kind} folded` : kind}>
          <h3>
            {foldable && banks === SHUTDOWN_BANKS ? (
              <button type="button" aria-expanded={!folded} onClick={() => setOpened(folded)}>
                {title}: all out
              </button>
            ) : (
              title
            )}
          </h3>
          <div className="banks">
            {(folded && banks === SHUTDOWN_BANKS ? [] : banks).map((bank) => (
              <div key={bank} className="bank">
                <div>{bank}</div>
                <div className="groups">
                  {ROD_GROUPS.filter((other) => other.bank === bank).map(({ group, name }) => {
                    const percent = rods[bank][group] as number
                    const lit = Math.floor((percent / 100) * DASHES)
                    // Withdrawing, the next dash to light; inserting or dropping, the next to go dark
                    const next = movingOut.includes(name) ? Math.min(lit, DASHES - 1) : Math.max(lit - 1, 0)
                    return (
                      <div key={name} className="rod-group">
                        {/* A bank with one group needs no number */}
                        <div className="group-number">{name === bank ? "\u00a0" : group + 1}</div>
                        <div
                          className="rods"
                          role="meter"
                          aria-label={`${name} withdrawn`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={formatWithdrawn(percent)}
                        >
                          {Array.from({ length: CLUSTERS[bank][group] as number }, (_, rod) => (
                            <div key={rod} className="rod">
                              <div className="rod-lit" style={{ height: lit * DASH_PITCH }} />
                              {moving.includes(name) && (
                                <div className="rod-next" style={{ bottom: next * DASH_PITCH }} />
                              )}
                            </div>
                          ))}
                        </div>
                        <div>{formatWithdrawn(percent)} %</div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}

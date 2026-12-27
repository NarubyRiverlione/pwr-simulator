/**
 * The core display: the shutdown and control banks apart and in their own colour, with a segmented line per rod of
 * each rod group and the group's position. While a group moves, the next dash on each of its rods blinks.
 */
import { CLUSTERS, CONTROL_BANKS, ROD_GROUPS, SHUTDOWN_BANKS } from "../engine/index.ts"
import type { Snapshot } from "../engine/index.ts"

const SECTIONS = [
  ["Shutdown banks", SHUTDOWN_BANKS, "shutdown-banks"],
  ["Control banks", CONTROL_BANKS, "control-banks"],
] as const

// Never shows 100 % for rods that are not fully out
const shown = (percent: number) => (percent < 100 ? Math.min(99, Math.round(percent)) : 100)

// A rod is a stack of dashes; the pitch matches .rod in styles/reactor.css
const DASHES = 40
const DASH_PITCH = 6

type Props = Pick<Snapshot, "rods" | "moving" | "movingOut">

export function CoreDisplay({ rods, moving, movingOut }: Props) {
  return (
    <section aria-label="Core display" className="core-display">
      {SECTIONS.map(([title, banks, kind]) => (
        <div key={title} className={kind}>
          <h3>{title}</h3>
          <div className="banks">
            {banks.map((bank) => (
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
                          aria-valuenow={shown(percent)}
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
                        <div>{shown(percent)} %</div>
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

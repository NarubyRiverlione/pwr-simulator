/**
 * Boron control on the reactor panel: the concentration, the choice of borate or dilute, the switch for the amount and
 * the running injection, which locks both choices. The engine refuses what cannot be done and the status LCD says why.
 */
import { useState } from "react"
import type { Command, InjectionKind, Snapshot } from "../engine/index.ts"
import { AmountSwitch } from "./AmountSwitch.tsx"
import { formatBoron, formatLitres } from "./format.ts"
import { Reading } from "./Reading.tsx"

const KINDS: readonly InjectionKind[] = ["borate", "dilute"]

// The litres per position: a position changes the concentration about as much either way
const SUPPLIES = {
  borate: { label: "Borate", supply: "acid", amounts: [15, 30, 150, 750, 3500] },
  dilute: { label: "Dilute", supply: "water", amounts: [100, 250, 1000, 5000, 25000] },
} as const

const NORMAL_TRIM = 1

type Props = Pick<Snapshot, "boron" | "injection"> & { send: (command: Command) => void }

// The kind and switch position of an injection; -1 for an amount the switch does not have
const settingOf = ({ kind, litres }: { kind: InjectionKind; litres: number }) => ({
  kind,
  position: SUPPLIES[kind].amounts.findIndex((amount) => amount === litres),
})

export function BoronControl({ boron, injection, send }: Props) {
  const running = injection && settingOf(injection)
  // Starts from a running injection, so that leaving the page and coming back does not turn the switch
  const [picked, setPicked] = useState(running ?? { kind: "borate" as InjectionKind, position: NORMAL_TRIM })
  const { kind, position } = running ?? picked
  const litres = SUPPLIES[kind].amounts[position]

  return (
    <section className="plate boron-control">
      <h2>Boron</h2>
      <div className="boron-layout">
        <div>
          <div className="readings">
            <Reading name="Boron concentration" value={formatBoron(boron)} />
            <Reading name="Injected" value={injection ? formatLitres(injection.injected) : "—"} />
          </div>
          <div className="controls">
            {KINDS.map((value) => (
              <button
                key={value}
                type="button"
                className={`supply ${SUPPLIES[value].supply}`}
                aria-pressed={kind === value}
                disabled={running !== null}
                onClick={() => setPicked({ kind: value, position })}
              >
                {SUPPLIES[value].label}
              </button>
            ))}
            <button
              type="button"
              disabled={litres === undefined}
              onClick={() => litres !== undefined && send({ type: "startInjection", kind, litres })}
            >
              Start
            </button>
            <button type="button" onClick={() => send({ type: "stopInjection" })}>
              Stop
            </button>
          </div>
        </div>
        <AmountSwitch
          water={SUPPLIES.dilute.amounts}
          acid={SUPPLIES.borate.amounts}
          position={position}
          locked={running !== null}
          onTurn={(next) => setPicked({ kind, position: next })}
        />
      </div>
    </section>
  )
}

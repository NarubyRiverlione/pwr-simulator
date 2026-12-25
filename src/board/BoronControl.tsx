/**
 * Boron control on the reactor panel: the concentration, the choice of borate or dilute, the amount and the running
 * injection. The engine refuses what cannot be done and the status LCD says why.
 */
import { useState } from "react"
import type { Command, InjectionKind, Snapshot } from "../engine/index.ts"
import { formatBoron, formatLitres } from "./format.ts"
import { Reading } from "./Reading.tsx"

const KINDS: readonly (readonly [InjectionKind, string, string])[] = [
  ["borate", "Borate", "boric acid"],
  ["dilute", "Dilute", "water"],
]

type Props = Pick<Snapshot, "boron" | "injection"> & { send: (command: Command) => void }

export function BoronControl({ boron, injection, send }: Props) {
  const [picked, setPicked] = useState<InjectionKind>("borate")
  const [amount, setAmount] = useState("")
  // A running injection shows its own kind
  const kind = injection?.kind ?? picked
  const supply = KINDS.find(([other]) => other === kind)?.[2]
  const running =
    injection === null ? "—" : `${formatLitres(injection.injected)} of ${formatLitres(injection.litres)} L`

  return (
    <section className="plate boron-control">
      <h2>Boron</h2>
      <div className="readings">
        <Reading name="Boron concentration" value={formatBoron(boron)} />
        <Reading name="Injected" value={running} />
      </div>
      <form
        className="controls"
        onSubmit={(event) => {
          event.preventDefault()
          send({ type: "startInjection", kind, litres: Number(amount) })
        }}
      >
        {KINDS.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => setPicked(value)}>
            {label}
          </button>
        ))}
        <label>
          Litres of {supply}{" "}
          <input
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <button type="submit">Start</button>
        <button type="button" onClick={() => send({ type: "stopInjection" })}>
          Stop
        </button>
      </form>
    </section>
  )
}

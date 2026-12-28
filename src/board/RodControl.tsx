/**
 * Rod control: the next-group LCD, the rod sequence, the choice of a bank and then one of its groups, the rod
 * switch and the rod lever. The lever works only with a complete selection. The sequence is shown as the preferred way to withdraw.
 */
import { useState } from "react"
import { CONTROL_BANKS, ROD_GROUPS, SHUTDOWN_BANKS } from "../engine/index.ts"
import type { Bank, Command, RodSelection, Snapshot } from "../engine/index.ts"
import { RodLever } from "./RodLever.tsx"

const BANK_ROWS = [SHUTDOWN_BANKS, CONTROL_BANKS]

const NUMBERS = [0, 1]

const groupsOf = (bank: Bank | null) => ROD_GROUPS.filter((group) => group.bank === bank)

export function RodControl({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  const { rodSelection, nextGroup, lever, fastRods, latching } = snapshot
  // A bank picked on the board that still needs its group; the engine knows nothing of it
  const [pending, setPending] = useState<Bank | null>(null)

  const chosen = ROD_GROUPS.find((group) => group.name === rodSelection)
  const bank = pending ?? chosen?.bank ?? null
  const groups = groupsOf(bank)

  const select = (selection: RodSelection) => {
    setPending(null)
    send({ type: "selectRods", selection })
  }

  // A bank with one group is a complete selection by itself
  const pickBank = (next: Bank) => {
    if (groupsOf(next).length === 1) select(next)
    else setPending(next === chosen?.bank ? null : next)
  }

  const button = (label: string, pressed: boolean, onClick: () => void, disabled = false) => {
    return (
      <button key={label} type="button" aria-pressed={pressed} disabled={disabled} onClick={onClick}>
        {label}
      </button>
    )
  }

  return (
    <section className="plate rod-control">
      <h2>Rod control</h2>
      <output aria-label="Next group" className="lcd next-group-lcd">
        {nextGroup}
      </output>
      <div className="controls">
        {button("Rod sequence (preferred)", pending === null && rodSelection === "sequence", () =>
          select("sequence"),
        )}
      </div>
      <fieldset>
        <legend>Bank</legend>
        {BANK_ROWS.map((row) => (
          <div key={row[0]} className="controls">
            {row.map((name) => button(name, bank === name, () => pickBank(name)))}
          </div>
        ))}
      </fieldset>
      <fieldset>
        <legend>Group</legend>
        <div className="controls">
          {NUMBERS.map((index) => {
            const group = groups.length > 1 ? groups[index] : undefined
            return button(
              String(index + 1),
              pending === null && group !== undefined && group.name === rodSelection,
              () => group && select(group.name),
              group === undefined,
            )
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>Rod speed</legend>
        <div className="controls">
          {button("Normal", !fastRods, () => send({ type: "setRodSpeed", fast: false }))}
          {button("Fast", fastRods, () => send({ type: "setRodSpeed", fast: true }))}
        </div>
      </fieldset>
      <RodLever
        latching={latching}
        lever={lever}
        send={send}
        disabled={pending !== null || rodSelection === null}
      />
    </section>
  )
}

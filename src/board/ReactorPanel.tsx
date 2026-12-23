/**
 * The reactor panel: neutron readings, core display, rod selection and rod lever. The sequence is shown as the preferred way to
 * withdraw; single banks and groups stay free to use. Temperature gauges follow later.
 */
import { CONTROL_BANKS, ROD_GROUPS, SHUTDOWN_BANKS } from "../engine/index.ts"
import type { Command, RodSelection, Snapshot } from "../engine/index.ts"
import { CoreDisplay } from "./CoreDisplay.tsx"
import { NeutronReadings } from "./NeutronReadings.tsx"
import { Protections } from "./Protections.tsx"
import { RodLever } from "./RodLever.tsx"

// Each bank, followed by its groups if it has more than one
const SINGLE: readonly RodSelection[] = [...SHUTDOWN_BANKS, ...CONTROL_BANKS].flatMap((bank) => {
  const groups = ROD_GROUPS.filter((group) => group.bank === bank).map((group) => group.name)
  return groups.length > 1 ? [bank, ...groups] : [bank]
})

export function ReactorPanel({ snapshot, send }: { snapshot: Snapshot; send: (command: Command) => void }) {
  const choice = (selection: RodSelection, label: string) => (
    <button
      key={selection}
      type="button"
      aria-pressed={snapshot.rodSelection === selection}
      onClick={() => send({ type: "selectRods", selection })}
    >
      {label}
    </button>
  )
  return (
    <>
      <div className="wall">
        <NeutronReadings {...snapshot} />
      </div>
      <div className="plate">
        <h2>Core display</h2>
        <CoreDisplay rods={snapshot.rods} nextGroup={snapshot.nextGroup} />
      </div>
      <div className="desk">
        <section className="plate">
          <h2>Rod control</h2>
          <fieldset>
            <legend>Rod selection</legend>
            <div className="controls">{choice("sequence", "Rod sequence (preferred)")}</div>
            <div className="controls">{SINGLE.map((selection) => choice(selection, selection))}</div>
          </fieldset>
          <RodLever lever={snapshot.lever} send={send} />
        </section>
        <Protections {...snapshot} send={send} />
      </div>
    </>
  )
}

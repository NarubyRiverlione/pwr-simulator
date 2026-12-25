/**
 * The protections on the reactor panel: scram reset with a lamp for dropped rods, and a box per startup block.
 */
import { STARTUP_BLOCKS } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"

type Props = Pick<Snapshot, "scram" | "blockedScrams" | "blockableScrams"> & {
  send: (command: Command) => void
}

export function Protections({ scram, blockedScrams, blockableScrams, send }: Props) {
  return (
    <section aria-label="Protections" className="plate protections">
      <h2>Protections</h2>
      <fieldset>
        <legend>Scram</legend>
        <div className="controls">
          <button type="button" aria-label="Reset scram" onClick={() => send({ type: "resetScram" })}>
            Reset
          </button>
          <span className={scram === null ? "lamp" : "lamp lit critical"}>Scrammed</span>
        </div>
      </fieldset>
      {STARTUP_BLOCKS.map(({ id, name }) => {
        const blocked = blockedScrams.includes(id)
        return (
          <fieldset key={id}>
            <legend>{name}</legend>
            <div className="controls">
              <button
                type="button"
                aria-label={`Block ${name}`}
                aria-pressed={blocked}
                onClick={() => send({ type: "blockScram", scram: id, on: !blocked })}
              >
                Block
              </button>
              <span className={blockableScrams.includes(id) ? "lamp lit" : "lamp"}>Block available</span>
            </div>
          </fieldset>
        )
      })}
    </section>
  )
}

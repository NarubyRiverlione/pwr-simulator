/**
 * The protections on the reactor panel's desk: scram reset, the startup blocks and a lamp for dropped rods.
 */
import { STARTUP_BLOCKS } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"

type Props = Pick<Snapshot, "scram" | "blockedScrams" | "blockableScrams"> & {
  send: (command: Command) => void
}

export function Protections({ scram, blockedScrams, blockableScrams, send }: Props) {
  return (
    <fieldset>
      <legend>Protections</legend>
      <p>
        <button type="button" onClick={() => send({ type: "resetScram" })}>
          Reset scram
        </button>
        <span className={scram === null ? "lamp" : "lamp lit"}>Scrammed</span>
      </p>
      {STARTUP_BLOCKS.map(({ id, name }) => {
        const blocked = blockedScrams.includes(id)
        return (
          <p key={id}>
            <button
              type="button"
              aria-pressed={blocked}
              onClick={() => send({ type: "blockScram", scram: id, on: !blocked })}
            >
              Block {name}
            </button>
            <span className={blockableScrams.includes(id) ? "lamp lit" : "lamp"}>Block available</span>
          </p>
        )
      })}
    </fieldset>
  )
}

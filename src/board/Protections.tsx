/**
 * The protections on the reactor panel: scram reset handle, a box per startup block and the card of all limits.
 */
import { STARTUP_BLOCKS } from "../engine/index.ts"
import type { Command, Snapshot } from "../engine/index.ts"
import { ReferenceCard } from "./ReferenceCard.tsx"
import type { CardState } from "./ReferenceCard.tsx"
import { ResetHandle } from "./ResetHandle.tsx"

type Props = Pick<Snapshot, "blockedScrams" | "blockableScrams"> &
  CardState & {
    send: (command: Command) => void
  }

export function Protections({ blockedScrams, blockableScrams, send, openCard, showCard }: Props) {
  return (
    <section aria-label="Protections" className="plate protections">
      <h2>Protections</h2>
      <ReferenceCard card="scram-limits" openCard={openCard} showCard={showCard} />
      <fieldset>
        <legend>Scram</legend>
        <div className="controls">
          <ResetHandle onReset={() => send({ type: "resetScram" })} />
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

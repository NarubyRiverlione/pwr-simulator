/**
 * The "?" button of a subpanel and the reference card it opens beside that subpanel. The card is not modal and only the
 * button and its own close button close it, so the operator works the controls with it open. The board holds which
 * card is open; where each one opens is in the stylesheet.
 */
import { useRef } from "react"
import { CARDS } from "./cards.tsx"
import type { CardId } from "./cards.tsx"

export type CardState = { openCard: CardId | null; showCard: (card: CardId | null) => void }

export function ReferenceCard({ card, openCard, showCard }: CardState & { card: CardId }) {
  const toggle = useRef<HTMLButtonElement>(null)
  const open = openCard === card
  const { title, name, content } = CARDS[card]

  const close = () => {
    showCard(null)
    // The close button goes with the card, and would take the focus with it
    toggle.current?.focus()
  }

  return (
    <>
      <button
        type="button"
        ref={toggle}
        className="card-toggle"
        aria-label={name}
        aria-expanded={open}
        onClick={() => showCard(open ? null : card)}
      >
        ?
      </button>
      {open && (
        <dialog open className={`reference-card ${card}`} aria-label={name}>
          <div className="card-title">
            <h3>{title}</h3>
            <button type="button" aria-label="Close reference card" onClick={close}>
              ✕
            </button>
          </div>
          {content}
        </dialog>
      )}
    </>
  )
}

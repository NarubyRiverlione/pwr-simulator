/**
 * The "?" button of a subpanel and the reference card it opens. The card is not modal and only the button and its own
 * close button close it, so the operator works the controls with it open. The board holds which card is open; where
 * each one opens is in the stylesheet, and can differ per page. A card that opens over another subpanel than its button's
 * takes the two apart.
 */
import { CARDS } from "./cards.tsx"
import type { CardId } from "./cards.tsx"

export type CardState = { openCard: CardId | null; showCard: (card: CardId | null) => void }

type CardProps = CardState & { card: CardId }

const toggleId = (card: CardId) => `card-toggle-${card}`

export function ReferenceCard(props: CardProps) {
  return (
    <>
      <CardToggle {...props} />
      <CardDialog {...props} />
    </>
  )
}

export function CardToggle({ card, openCard, showCard }: CardProps) {
  const open = openCard === card
  return (
    <button
      type="button"
      id={toggleId(card)}
      className="card-toggle"
      aria-label={CARDS[card].name}
      aria-expanded={open}
      onClick={() => showCard(open ? null : card)}
    >
      ?
    </button>
  )
}

export function CardDialog({ card, openCard, showCard }: CardProps) {
  if (openCard !== card) return null
  const { title, name, content, note } = CARDS[card]

  const close = () => {
    showCard(null)
    // The close button goes with the card, and would take the focus with it
    document.getElementById(toggleId(card))?.focus()
  }

  return (
    <dialog open className={`reference-card ${card}`} aria-label={name}>
      <div className="card-title">
        <h3>{title}</h3>
        {note && <p>{note}</p>}
        <button type="button" aria-label="Close reference card" onClick={close}>
          ✕
        </button>
      </div>
      {content}
    </dialog>
  )
}

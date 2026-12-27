/**
 * Which reference card is open. The board holds it, so a preset load, which remounts the reactor panel, leaves the card
 * open. Leaving the page of a card closes it. A card of more than one page stays open: the other pages do not draw it.
 */
import { useState } from "react"
import { CARDS } from "./cards.tsx"
import type { CardId } from "./cards.tsx"
import type { Page } from "./pages.ts"

export function useOpenCard(page: Page) {
  const [openCard, showCard] = useState<CardId | null>(null)
  if (openCard) {
    const { pages } = CARDS[openCard]
    if (pages.length === 1 && !pages.includes(page)) showCard(null)
  }
  return [openCard, showCard] as const
}

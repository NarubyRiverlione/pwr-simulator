/**
 * Which reference card is open. The board holds it, so a preset load, which remounts the reactor panel, leaves the card
 * open; leaving the page of the card closes it.
 */
import { useState } from "react"
import { CARDS } from "./cards.tsx"
import type { CardId } from "./cards.tsx"
import type { Page } from "./pages.ts"

export function useOpenCard(page: Page) {
  const [openCard, showCard] = useState<CardId | null>(null)
  if (openCard && CARDS[openCard].page !== page) showCard(null)
  return [openCard, showCard] as const
}

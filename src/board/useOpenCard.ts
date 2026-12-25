/**
 * Which reference card is open. The board holds it, so a preset load, which remounts the reactor panel, leaves the card
 * open; leaving the reactor page closes it.
 */
import { useState } from "react"
import type { CardId } from "./cards.tsx"
import type { Page } from "./pages.ts"

export function useOpenCard(page: Page) {
  const [openCard, showCard] = useState<CardId | null>(null)
  if (openCard && page !== "reactor") showCard(null)
  return [openCard, showCard] as const
}

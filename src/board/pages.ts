/**
 * The pages of the board. Each has its own address in the URL hash, so reloading or linking keeps the page.
 */
import { useEffect, useSyncExternalStore } from "react"

export const PAGES = [
  "primary-overview",
  "secondary-overview",
  "reactor",
  "primary",
  "steam-generation",
  "secondary",
  "turbine",
  "generator",
] as const

export type Page = (typeof PAGES)[number]

export const PAGE_NAMES: Readonly<Record<Page, string>> = {
  "primary-overview": "Primary overview",
  "secondary-overview": "Secondary overview",
  reactor: "Reactor",
  primary: "Primary loop",
  "steam-generation": "Steam generation",
  secondary: "Secondary loop",
  turbine: "Turbine",
  generator: "Generator",
}

const PAGE_STEPS: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  PageDown: 1,
  ArrowLeft: -1,
  PageUp: -1,
}

// The digit that opens a page, in the order of the pages
export const shortcutOf = (page: Page) => PAGES.indexOf(page) + 1

// By physical key too: an AZERTY keyboard types no digit on these keys without Shift
const pageOfDigit = ({ key, code }: KeyboardEvent) =>
  PAGES.find((page) => key === `${shortcutOf(page)}` || code === `Digit${shortcutOf(page)}`)

function currentPage(): Page {
  const address = window.location.hash.slice(1)
  return PAGES.find((page) => page === address) ?? "primary-overview"
}

export function goTo(page: Page): void {
  window.location.hash = page
}

// Modified keys belong to the browser, such as Alt with an arrow for back and forward
function isModified(event: KeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
}

function subscribe(changed: () => void) {
  window.addEventListener("hashchange", changed)
  return () => window.removeEventListener("hashchange", changed)
}

// Arrows, digits and Escape in an input are for what is typed there. A tick box takes none of them
const isTyped = ({ target }: KeyboardEvent) =>
  target instanceof HTMLInputElement && target.type !== "checkbox"

// A prevented key has been used already, such as an arrow on a focused knob
const isForElsewhere = (event: KeyboardEvent) => event.defaultPrevented || isModified(event) || isTyped(event)

// The page from the address; arrow keys and Page Up/Down move between pages, a digit opens its page, Esc the primary overview
export function usePage(): Page {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isForElsewhere(event)) return
      const step = PAGE_STEPS[event.key]
      const numbered = pageOfDigit(event)
      if (step !== undefined) {
        event.preventDefault()
        const next = PAGES.indexOf(currentPage()) + step + PAGES.length
        goTo(PAGES[next % PAGES.length] as Page)
      } else if (numbered) {
        goTo(numbered)
      } else if (event.key === "Escape") {
        goTo("primary-overview")
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  return useSyncExternalStore(subscribe, currentPage)
}

/**
 * The pages of the board. Each has its own address in the URL hash, so reloading or linking keeps the page.
 */
import { useEffect, useSyncExternalStore } from "react"

export const PAGES = [
  "overview",
  "reactor",
  "primary",
  "secondary",
  "feedwater",
  "condenser",
  "overview-primary",
  "overview-secondary",
] as const

export type Page = (typeof PAGES)[number]

export const PAGE_NAMES: Readonly<Record<Page, string>> = {
  overview: "Overview",
  reactor: "Reactor",
  primary: "Primary loop",
  secondary: "Secondary loop",
  feedwater: "Feedwater",
  condenser: "Condenser",
  "overview-primary": "Overview: primary",
  "overview-secondary": "Overview: secondary",
}

const PAGE_STEPS: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  PageDown: 1,
  ArrowLeft: -1,
  PageUp: -1,
}

function currentPage(): Page {
  const address = window.location.hash.slice(1)
  return PAGES.find((page) => page === address) ?? "overview"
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

// Arrows and Escape in an input are for what is typed there
const isTyped = ({ target }: KeyboardEvent) => target instanceof HTMLInputElement

// The page from the address; arrow keys and Page Up/Down move between pages, Esc goes to the overview
export function usePage(): Page {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A prevented key has been used already, such as Escape on an open menu
      if (event.defaultPrevented || isModified(event) || isTyped(event)) return
      const step = PAGE_STEPS[event.key]
      if (step !== undefined) {
        event.preventDefault()
        const next = PAGES.indexOf(currentPage()) + step + PAGES.length
        goTo(PAGES[next % PAGES.length] as Page)
      } else if (event.key === "Escape") {
        goTo("overview")
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  return useSyncExternalStore(subscribe, currentPage)
}

/**
 * Whether the window is 1600 px wide or more, following it as it is resized. It is the width the stylesheet changes at.
 * No matchMedia means a narrow window.
 */
import { useSyncExternalStore } from "react"

const NARROW = "(width < 1600px)"

function subscribe(changed: () => void) {
  const query = window.matchMedia?.(NARROW)
  query?.addEventListener?.("change", changed)
  return () => query?.removeEventListener?.("change", changed)
}

const isWide = () => !(window.matchMedia?.(NARROW).matches ?? true)

export const useWideScreen = () => useSyncExternalStore(subscribe, isWide)

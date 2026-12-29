/**
 * The size of an element in pixels, following it as it changes. Before it is measured, and without ResizeObserver, it is
 * 400 by 210.
 */
import { useCallback, useState } from "react"

const UNMEASURED = { width: 400, height: 210 }

export function useSize() {
  const [size, setSize] = useState(UNMEASURED)
  const ref = useCallback((element: HTMLElement | null) => {
    if (element === null || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver((entries) => {
      for (const { contentRect } of entries) {
        const { width, height } = contentRect
        // A hidden element has no size to draw to
        if (width > 0 && height > 0) setSize({ width, height })
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

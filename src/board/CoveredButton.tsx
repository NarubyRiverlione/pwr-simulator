/**
 * A button in a hazard frame under a clear cover on a hinge. The cover lifts for the pointer and the focus. It is
 * only seen: a click or a tap goes to the button below it.
 */
import type { ReactNode } from "react"
import "./board.css"

export function CoveredButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <span className="covered">
      <button type="button" onClick={onClick}>
        {children}
      </button>
      <span className="cover" aria-hidden="true" />
    </span>
  )
}

/**
 * A button under a clear cover on a hinge, in a hazard frame where asked for. The cover lifts for the pointer, the
 * keyboard focus and the press itself. It is only seen: a click or a tap goes to the button below it.
 */
import type { ReactNode } from "react"
import "./board.css"

type Props = {
  onClick: () => void
  // The look of the button itself
  className?: string
  hazard?: boolean
  children: ReactNode
}

export function CoveredButton({ onClick, className, hazard = false, children }: Props) {
  return (
    <span className={hazard ? "covered hazard" : "covered"}>
      <button type="button" className={className} onClick={onClick}>
        {children}
      </button>
      <span className="cover" aria-hidden="true" />
    </span>
  )
}

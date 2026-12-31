/**
 * The operating procedure, floating over the page where the operator drags it by its title, and open while the operator
 * changes pages: a chapter at a time with its
 * start, steps to tick off, what to watch and how it ends (ADR 0019).
 */
import type { PointerEvent } from "react"
import { useRef } from "react"
import { CardTable } from "./CardTable.tsx"
import { CHAPTERS } from "./procedure.ts"
import type { ProcedureState } from "./useProcedure.ts"

export const PROCEDURE_BUTTON = "procedure-toggle"

// How much of the panel stays inside the window, so that it can always be taken back
const KEPT = 40
// The height that stays above the lower edge: the title, the chapters and a step
const KEPT_HEIGHT = 200

const within = (value: number, most: number) => Math.min(Math.max(value, 0), Math.max(most, 0))

function Items({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <>
      <h4>{title}</h4>
      <ul>
        {items.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </>
  )
}

// Puts the end of a chapter in view as it appears
const intoView = (element: HTMLDivElement | null) => element?.scrollIntoView?.({ block: "nearest" })

export function ProcedurePanel({ procedure }: { procedure: ProcedureState }) {
  const { chapter, atEnd, show, ticks, tick, setOpen, place, move } = procedure
  // From the pointer to the corner of the panel, while it is dragged
  const grip = useRef<{ x: number; y: number } | null>(null)
  const shown = CHAPTERS[chapter]
  if (!shown) return null

  const close = () => {
    setOpen(false)
    // The close button goes with the panel, and would take the focus with it
    document.getElementById(PROCEDURE_BUTTON)?.focus()
  }

  const grab = (event: PointerEvent<HTMLHeadingElement>) => {
    const panel = event.currentTarget.parentElement?.getBoundingClientRect()
    if (!panel || event.button !== 0) return
    event.preventDefault()
    // Keeps the drag when the pointer outruns the title
    event.currentTarget.setPointerCapture?.(event.pointerId)
    grip.current = { x: event.clientX - panel.left, y: event.clientY - panel.top }
  }
  const drag = ({ clientX, clientY }: PointerEvent) => {
    if (!grip.current) return
    move({
      left: within(clientX - grip.current.x, window.innerWidth - KEPT),
      top: within(clientY - grip.current.y, window.innerHeight - KEPT_HEIGHT),
    })
  }
  const drop = () => {
    grip.current = null
  }

  return (
    <section
      aria-label="Procedure"
      className="plate procedure"
      // Shorter the lower it is put, so that its last steps can still be scrolled to
      style={
        place
          ? { ...place, right: "auto", maxHeight: `min(70vh, calc(100vh - ${place.top + 8}px))` }
          : undefined
      }
    >
      <h2 onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
        Procedure
      </h2>
      <button type="button" className="close" aria-label="Close procedure" onClick={close}>
        ✕
      </button>
      <div className="controls">
        {CHAPTERS.map(({ title }, index) => (
          <button
            key={title}
            type="button"
            aria-label={`Chapter ${index + 1}: ${title}`}
            title={title}
            aria-pressed={index === chapter}
            onClick={() => show(index)}
          >
            {index + 1}
          </button>
        ))}
      </div>
      {/* Keyed, so that another chapter starts at its top */}
      <div key={chapter} className="chapter">
        <h3>
          {chapter + 1}. {shown.title}
        </h3>
        <p>{shown.summary}</p>
        <Items title="Start" items={shown.start} />
        <h4>Steps</h4>
        <ol>
          {shown.steps.map(({ page, action, check }, index) => {
            const step = `${chapter}.${index}`
            return (
              <li key={step} className={ticks.has(step) ? "ticked" : undefined}>
                <label>
                  <input type="checkbox" checked={ticks.has(step)} onChange={() => tick(step)} />
                  <span>
                    {index + 1}. <strong>{page}:</strong> {action} <em>→ {check}</em>
                  </span>
                </label>
              </li>
            )
          })}
        </ol>
        {shown.table && (
          <>
            <h4>{shown.table.title}</h4>
            {shown.table.note.map((text) => (
              <p key={text}>{text}</p>
            ))}
            <CardTable head={shown.table.head} rows={shown.table.rows} />
          </>
        )}
        <Items title="Watch" items={shown.watch} />
        <div ref={atEnd ? intoView : undefined}>
          <Items title="End" items={shown.end} />
        </div>
      </div>
    </section>
  )
}

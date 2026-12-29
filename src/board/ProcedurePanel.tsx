/**
 * The operating procedure, beside the page and open while the operator changes pages: a chapter at a time with its
 * start, steps to tick off, what to watch and how it ends (ADR 0019).
 */
import { CHAPTERS } from "./procedure.ts"
import type { ProcedureState } from "./useProcedure.ts"

export const PROCEDURE_BUTTON = "procedure-toggle"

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

export function ProcedurePanel({ procedure }: { procedure: ProcedureState }) {
  const { chapter, show, ticks, tick, setOpen } = procedure
  const shown = CHAPTERS[chapter]
  if (!shown) return null

  const close = () => {
    setOpen(false)
    // The close button goes with the panel, and would take the focus with it
    document.getElementById(PROCEDURE_BUTTON)?.focus()
  }

  return (
    <section aria-label="Procedure" className="plate procedure">
      <h2>Procedure</h2>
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
        <Items title="Watch" items={shown.watch} />
        <Items title="End" items={shown.end} />
      </div>
    </section>
  )
}

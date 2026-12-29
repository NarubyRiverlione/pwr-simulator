/**
 * The plant guide as a full page, opened from the landing page: the text of docs/plant/guide.md beside the list of its
 * chapters and "Back". It opens at its top, or at the chapter or component named by `at`.
 */
import { useEffect } from "react"
import { GUIDE, GUIDE_CHAPTERS } from "./guide.ts"
import type { Block } from "./guide.ts"
import "./board.css"

const HEADINGS = ["p", "h1", "h2", "h3", "h4"] as const

// Every second part stood between two pairs of stars
const bold = (text: string) =>
  text.split("**").map((part, index) => (index % 2 === 1 ? <strong key={index}>{part}</strong> : part))

function Part({ level, text, id }: Block) {
  const Tag = HEADINGS[level] ?? "p"
  return <Tag id={id}>{bold(text)}</Tag>
}

// Not by the address: the address keeps the page of the board that "Start" opens
const show = (id: string) => document.getElementById(id)?.scrollIntoView()

export function PlantGuide({ at, onBack }: { at?: string; onBack: () => void }) {
  // A body without a value: a browser may answer a scroll with a promise, which React would take for a cleanup
  useEffect(() => {
    show(at ?? "guide")
  }, [at])
  return (
    <main className="guide" id="guide">
      <nav className="plate" aria-label="Chapters">
        <button type="button" className="game" onClick={onBack}>
          Back
        </button>
        <ul>
          {GUIDE_CHAPTERS.map(({ id = "", text }) => (
            <li key={id}>
              <button type="button" className="game" onClick={() => show(id)}>
                {text}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <article className="plate">
        {GUIDE.map((part, index) => (
          <Part key={index} {...part} />
        ))}
      </article>
    </main>
  )
}

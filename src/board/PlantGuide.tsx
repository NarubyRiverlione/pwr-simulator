/**
 * The plant guide as a full page, opened from the landing page: the text of docs/plant/guide.md beside the list of its
 * chapters and "Back". It opens at its top, or at the chapter or component named by `at`.
 *
 * Chapter 3 begins with the plant diagram (#123). A component chosen there is marked and its text is shown; the reactor
 * has its text in chapter 2. Each of these texts has a link back to the diagram, which the document does not.
 */
import { Fragment, useEffect, useState } from "react"
import { GUIDE, GUIDE_CHAPTERS } from "./guide.ts"
import type { Block } from "./guide.ts"
import { PlantDiagram } from "./PlantDiagram.tsx"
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

const DIAGRAM = "plant-diagram"

// The texts that a component of the diagram opens: those of the components, and of the reactor
const inDiagram = ({ level, id }: Block) => level === 4 || id === "the-reactor"

// To the diagram, with the component of this text marked and focused
function toDiagram(id: string) {
  document.querySelector<SVGElement>(`#${DIAGRAM} [data-guide="${id}"]`)?.focus({ preventScroll: true })
  show(DIAGRAM)
}

export function PlantGuide({ at, onBack }: { at?: string | undefined; onBack: () => void }) {
  const [marked, setMarked] = useState(at)
  const open = (id: string) => {
    setMarked(id)
    show(id)
  }
  const back = (id: string) => {
    setMarked(id)
    toDiagram(id)
  }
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
          <Fragment key={index}>
            <Part {...part} />
            {part.id === "the-components" && (
              <figure className="plate drawing" id={DIAGRAM}>
                <PlantDiagram onOpen={open} marked={marked} />
              </figure>
            )}
            {inDiagram(part) && (
              <button type="button" className="to-diagram" onClick={() => back(part.id ?? "")}>
                Back to the diagram
              </button>
            )}
          </Fragment>
        ))}
      </article>
    </main>
  )
}

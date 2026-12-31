/**
 * The plant guide as a full page, opened from the landing page: the text of docs/plant/guide.md beside the list of its
 * chapters, "Back" and "To the diagram". It opens at its top, or at the chapter or component named by `at`.
 *
 * The chapters run in columns. Chapter 3 begins with the plant diagram (#123) and has its components side by side in
 * their groups; the list folds them in and out. A component chosen in the diagram or the list is marked at its text and
 * in the diagram. The reactor has its text in chapter 2.
 */
import { useEffect, useState } from "react"
import { COMPONENTS_CHAPTER, GUIDE, GUIDE_CHAPTERS, GUIDE_COMPONENTS, splitAt } from "./guide.ts"
import type { Block } from "./guide.ts"
import { PlantDiagram } from "./PlantDiagram.tsx"
import "./board.css"

const HEADINGS = ["p", "h1", "h2", "h3", "h4"] as const

// Every second part stood between two pairs of stars
const bold = (text: string) =>
  text.split("**").map((part, index) => (index % 2 === 1 ? <strong key={index}>{part}</strong> : part))

function Text({ level, text, id }: Block) {
  const Tag = HEADINGS[level] ?? "p"
  return <Tag id={id}>{bold(text)}</Tag>
}

const texts = (blocks: readonly Block[]) => blocks.map((block, index) => <Text key={index} {...block} />)

// Not by the address: the address keeps the page of the board that "Start" opens
const show = (id: string) => document.getElementById(id)?.scrollIntoView()

const DIAGRAM = "plant-diagram"

// The title with its introduction, and the chapters
const [TITLE = [], ...CHAPTERS] = splitAt(GUIDE, 2)

const marking = (name: string, blocks: readonly Block[], marked: string | undefined) =>
  blocks[0]?.id !== undefined && blocks[0].id === marked ? `${name} marked` : name

type Marked = { marked: string | undefined }

// A group of components: its heading over them
function Group({ blocks, marked }: { blocks: readonly Block[] } & Marked) {
  const [heading = [], ...components] = splitAt(blocks, 4)
  return (
    <>
      {texts(heading)}
      <div className="components">
        {components.map((component) => (
          <section key={component[0]?.id} className={marking("component", component, marked)}>
            {texts(component)}
          </section>
        ))}
      </div>
    </>
  )
}

type ChapterProps = { blocks: readonly Block[]; onOpen: (id: string) => void } & Marked

function Chapter({ blocks, onOpen, marked }: ChapterProps) {
  if (blocks[0]?.id !== COMPONENTS_CHAPTER)
    return <section className={marking("flowing", blocks, marked)}>{texts(blocks)}</section>
  const [introduction = [], ...groups] = splitAt(blocks, 3)
  return (
    <section>
      {texts(introduction)}
      <figure id={DIAGRAM}>
        <PlantDiagram onOpen={onOpen} marked={marked} />
      </figure>
      {groups.map((group) => (
        <Group key={group[0]?.text} blocks={group} marked={marked} />
      ))}
    </section>
  )
}

// The last chapter that has begun in the upper quarter of the window, or the last one at the end of the page
function chapterInView() {
  const page = document.documentElement
  const headings = [...document.querySelectorAll(".guide h2")]
  const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2
  const begun = atEnd
    ? headings
    : headings.filter((heading) => heading.getBoundingClientRect().top <= window.innerHeight / 4)
  return (begun[begun.length - 1] ?? headings[0])?.id
}

function useChapterInView() {
  const [inView, setInView] = useState(GUIDE_CHAPTERS[0]?.id)
  useEffect(() => {
    const look = () => setInView(chapterInView())
    window.addEventListener("scroll", look)
    window.addEventListener("resize", look)
    return () => {
      window.removeEventListener("scroll", look)
      window.removeEventListener("resize", look)
    }
  }, [])
  return inView
}

type ContentsProps = {
  unfolded: boolean
  onFold: () => void
  onChapter: (id: string) => void
  onComponent: (id: string) => void
} & Marked

// The table of contents: lines of text, with the components of chapter 3 folded under it
function Contents({ unfolded, onFold, onChapter, onComponent, marked }: ContentsProps) {
  const inView = useChapterInView()
  return (
    <ul>
      {GUIDE_CHAPTERS.map(({ id = "", text }) => (
        <li key={id}>
          <div className="entry">
            <button
              type="button"
              className="line"
              aria-current={id === inView ? "location" : undefined}
              onClick={() => onChapter(id)}
            >
              {text}
            </button>
            {id === COMPONENTS_CHAPTER && (
              <button
                type="button"
                className="fold"
                aria-label="Components"
                aria-expanded={unfolded}
                onClick={onFold}
              >
                {unfolded ? "▾" : "▸"}
              </button>
            )}
          </div>
          {id === COMPONENTS_CHAPTER && unfolded && (
            <ul>
              {GUIDE_COMPONENTS.map((component) => (
                <li key={component.id}>
                  <button
                    type="button"
                    className="line"
                    aria-current={component.id === marked ? "true" : undefined}
                    onClick={() => onComponent(component.id ?? "")}
                  >
                    {component.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}

// Whether opening this unfolds the components: their chapter or one of them
const unfolds = (id: string | undefined) =>
  id === COMPONENTS_CHAPTER || GUIDE_COMPONENTS.some((component) => component.id === id)

export function PlantGuide({ at, onBack }: { at?: string | undefined; onBack: () => void }) {
  const [marked, setMarked] = useState(at)
  const [unfolded, setUnfolded] = useState(() => unfolds(at))
  const go = (id: string) => {
    if (unfolds(id)) setUnfolded(true)
    show(id)
  }
  const open = (id: string) => {
    setMarked(id)
    go(id)
  }
  // With the marked component focused, when there is one
  const toDiagram = () => {
    document.querySelector<SVGElement>(`#${DIAGRAM} [data-guide="${marked}"]`)?.focus({ preventScroll: true })
    show(DIAGRAM)
  }
  // A body without a value: a browser may answer a scroll with a promise, which React would take for a cleanup
  useEffect(() => {
    show(at ?? "guide")
  }, [at])
  return (
    <main className="guide" id="guide">
      <nav className="plate" aria-label="Chapters">
        <div className="controls">
          <button type="button" className="game" onClick={onBack}>
            Back
          </button>
          <button type="button" className="game" onClick={toDiagram}>
            To the diagram
          </button>
        </div>
        <Contents
          unfolded={unfolded}
          onFold={() => setUnfolded(!unfolded)}
          onChapter={go}
          onComponent={open}
          marked={marked}
        />
      </nav>
      <article className="plate">
        {texts(TITLE)}
        {CHAPTERS.map((blocks) => (
          <Chapter key={blocks[0]?.id} blocks={blocks} onOpen={open} marked={marked} />
        ))}
      </article>
    </main>
  )
}

/**
 * PROTOTYPE. Operating by typing: "/" goes to it, a few letters of each word are enough, and each proposal says what is
 * now and what it becomes before Enter sends it. Made from the controls of the components.
 */
import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import { PLAYBACK_SPEEDS } from "../../src/engine/index.ts"
import type { Snapshot } from "../../src/engine/index.ts"
import type { Action, Component, Target } from "./model.ts"
import type { Do } from "./SidePanel.tsx"

type Proposal = {
  readonly say: string
  // What it changes
  readonly effect: string
  // Where in the plant, or null
  readonly id: string | null
  // Null while something is missing or wrong
  readonly run: (() => void) | null
  // What Tab and Enter fill in while a number is missing
  readonly fill: string
}

const MOST = 7

// Each typed word starts a word of the phrase, in the same order
function matches(phrase: string, typed: readonly string[]): boolean {
  let from = 0
  const words = phrase.toLowerCase().split(/[\s-]+/)
  return typed.every((word) => {
    const at = words.findIndex((other, index) => index >= from && other.startsWith(word))
    from = at + 1
    return at >= 0
  })
}

function targetProposal(target: Target, id: string, typed: readonly string[], run: Do): Proposal | null {
  const last = typed.at(-1) ?? ""
  const number = /^\d+([.,]\d+)?$/.test(last) ? Number(last.replace(",", ".")) : null
  if (!matches(target.say, number === null ? typed : typed.slice(0, -1))) return null
  const base = { id, fill: `${target.say} ` }
  const now = `now ${target.value.toFixed(1)} ${target.unit}`
  const say = number === null ? `${target.say} …` : `${target.say} ${number}`
  if (target.blocked)
    return {
      ...base,
      say,
      effect: `Blocked: ${target.blocked.why}. First "${target.blocked.action.say}"`,
      run: null,
    }
  if (number === null)
    return { ...base, say, effect: `${now}, type ${target.min} to ${target.max}`, run: null }
  if (number < target.min || number > target.max) {
    return { ...base, say, effect: `Only ${target.min} to ${target.max} ${target.unit}`, run: null }
  }
  return {
    ...base,
    say,
    effect: `${now} → ${number} ${target.unit}`,
    run: () => run(say, target.command(number)),
  }
}

function proposalsFor(
  text: string,
  components: readonly Component[],
  select: (id: string) => void,
  run: Do,
): Proposal[] {
  const typed = text
    .toLowerCase()
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
  if (typed.length === 0) return []
  const seen = new Set<string>()
  const controls = components.flatMap((component) =>
    component.controls.flatMap((control): Proposal[] => {
      if (control.kind === "target") {
        const proposal = targetProposal(control, component.id, typed, run)
        return proposal ? [proposal] : []
      }
      const word = (action: Action) => (action.is ?? action.label).toLowerCase()
      const active = control.actions.find((action) => action.now)
      const now = active && word(active)
      return control.actions
        .filter((action) => matches(action.say, typed))
        .map((action) => ({
          say: action.say,
          effect: action.now ? "Already so" : now ? `${now} → ${word(action)}` : action.label,
          id: component.id,
          run: () => run(action.say, action.command),
          fill: action.say,
        }))
    }),
  )
  const general = [
    { say: "scram", effect: "Drops all rods", command: { type: "scram" } },
    { say: "acknowledge alarms", effect: "Marks every alarm as seen", command: { type: "acknowledge" } },
    ...PLAYBACK_SPEEDS.map((speed) => ({
      say: speed === 0 ? "pause" : `playback ${speed}`,
      effect: speed === 0 ? "Stops plant time" : `${speed} s of plant time each second`,
      command: { type: "setSpeed", speed } as const,
    })),
  ] as const
  const others = general
    .filter(({ say }) => matches(say, typed))
    .map(({ say, effect, command }) => ({ say, effect, id: null, run: () => run(say, command), fill: say }))
  const shows = components
    .filter(({ name }) => matches(`show ${name}`, typed) || matches(name, typed))
    .map(({ id, name, state }) => ({
      say: `show ${name.toLowerCase()}`,
      effect: state,
      id,
      run: () => select(id),
      fill: `show ${name.toLowerCase()}`,
    }))
  return [...controls, ...others, ...shows]
    .filter(({ say }) => !seen.has(say) && seen.add(say))
    .slice(0, MOST)
}

type Props = {
  snapshot: Snapshot
  components: readonly Component[]
  select: (id: string) => void
  run: Do
  // The last command sent, by either way
  sent: string | null
}

export function CommandLine({ snapshot, components, select, run, sent }: Props) {
  const [text, setText] = useState("")
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const quick = event.key === "k" && (event.metaKey || event.ctrlKey)
      const slash = event.key === "/" && !(event.target instanceof HTMLInputElement)
      if (!quick && !slash) return
      event.preventDefault()
      input.current?.focus()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const proposals = proposalsFor(text, components, select, run)
  const chosen = proposals[Math.min(at, proposals.length - 1)]
  const write = (next: string) => {
    setText(next)
    setAt(0)
  }
  const take = (proposal: Proposal | undefined) => {
    if (!proposal) return
    if (!proposal.run) {
      write(proposal.fill)
      return
    }
    proposal.run()
    if (proposal.id !== null) select(proposal.id)
    write("")
  }
  const keys: Readonly<Record<string, () => void>> = {
    Enter: () => take(chosen),
    Tab: () => chosen && write(chosen.fill),
    ArrowDown: () => setAt((at + 1) % Math.max(proposals.length, 1)),
    ArrowUp: () => setAt((at + proposals.length - 1) % Math.max(proposals.length, 1)),
    Escape: () => {
      write("")
      input.current?.blur()
    },
  }
  const refusal = snapshot.status.find((message) => /refused/i.test(message))
  return (
    <div className="command">
      {proposals.length > 0 && (
        <ul role="listbox" aria-label="Proposals">
          {proposals.map((proposal) => (
            <li
              key={proposal.say}
              role="option"
              aria-selected={proposal === chosen}
              className={proposal.run ? "" : "cannot"}
              onPointerDown={(event) => {
                event.preventDefault()
                take(proposal)
              }}
            >
              <b>{proposal.say}</b>
              <span>{proposal.effect}</span>
            </li>
          ))}
        </ul>
      )}
      <span className="prompt">›</span>
      <input
        ref={input}
        aria-label="Command"
        autoComplete="off"
        spellCheck={false}
        placeholder="Press / and type: load 80, stop feed pump 1, bypass manual"
        value={text}
        onChange={(event) => write(event.target.value)}
        onKeyDown={(event: KeyboardEvent) => {
          const act = keys[event.key]
          if (!act || (event.key === "Tab" && !chosen)) return
          event.preventDefault()
          act()
        }}
      />
      <output aria-label="Answer" className={refusal ? "refused" : ""}>
        {refusal ?? (sent ? `Sent: ${sent}` : (snapshot.status[0] ?? ""))}
      </output>
    </div>
  )
}

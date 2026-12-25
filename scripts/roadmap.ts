/**
 * Rewrites ROADMAP.md from the GitHub milestones, the open issues and their blocked-by links, and the closed
 * issues that still need validation, read through `gh`. Only issues by the owner of the repo: it is public, and agents
 * read the result.
 * Usage: node scripts/roadmap.ts [ROADMAP.md]
 * No dependencies: plain Node runs it, so it needs no package.json.
 */
import { execFile } from "node:child_process"
import { writeFile } from "node:fs/promises"
import process from "node:process"
import { promisify } from "node:util"

type Issue = {
  number: number
  title: string
  labels: { name: string }[]
  milestone: { title: string } | null
  assignees: { login: string }[]
}
type Milestone = {
  number: number
  title: string
  state: string
  open_issues: number
  closed_issues: number
  html_url: string
}
type Ticket = Issue & { blockedBy: number[] }

// The map is the index over its tickets, never work to pick up.
const MAP_LABEL = "wayfinder:map"
// A bug goes before any milestone ticket.
const BUG_LABEL = "bug"
// On a closed ticket: the work is on dev, but the owner still has to check it.
const VALIDATION_LABEL = "needs-validation"
const TRIAGE_LABELS = ["needs-triage", "needs-info", "ready-for-agent", "ready-for-human", "wontfix"]
// `M<n> <name>` is a step of the reactor, `<epic> M<n> <name>` a step of an epic (ADR 0012).
const STEP_TITLE = /^(?:(.+) )?M(\d+) /
const REACTOR = "Reactor"
// These come after every epic, in this order, whatever their number; so does any title off the pattern.
const AFTER = "After the epics"
const AFTER_EPICS = ["M3 Xenon", "Nice to have"]

const run = promisify(execFile)

async function gh<T>(args: string[]): Promise<T> {
  const { stdout } = await run("gh", args)
  return JSON.parse(stdout) as T
}

function epicOf(title: string): string {
  const step = STEP_TITLE.exec(title)
  return step === null || AFTER_EPICS.includes(title) ? AFTER : (step[1] ?? REACTOR)
}

function stepOf(title: string): number {
  const after = AFTER_EPICS.indexOf(title)
  return after >= 0 ? after : Number(STEP_TITLE.exec(title)?.[2] ?? AFTER_EPICS.length)
}

// The reactor first, then the epics in the order they were created, then what comes after them.
function byEpic(milestones: Milestone[]): [string, Milestone[]][] {
  const epics = new Map<string, Milestone[]>([[REACTOR, []]])
  for (const m of [...milestones].sort((a, b) => a.number - b.number)) {
    const epic = epicOf(m.title)
    epics.set(epic, [...(epics.get(epic) ?? []), m])
  }
  const after = epics.get(AFTER) ?? []
  epics.delete(AFTER)
  return [...epics, [AFTER, after] as [string, Milestone[]]]
    .filter(([, steps]) => steps.length > 0)
    .map(([epic, steps]) => [epic, steps.sort((a, b) => stepOf(a.title) - stepOf(b.title))])
}

const labelsOf = (t: Issue): string[] => t.labels.map((l) => l.name)

const statusOf = (t: Issue): string =>
  labelsOf(t).find((l) => TRIAGE_LABELS.includes(l) || l.startsWith("wayfinder:")) ?? "—"

const isReady = (t: Ticket): boolean =>
  (statusOf(t).startsWith("ready-") || statusOf(t).startsWith("wayfinder:")) &&
  t.blockedBy.length === 0 &&
  t.assignees.length === 0

// A ticket comes after its open blockers; otherwise bugs first, then by milestone (none is last), then number.
function order(tickets: Ticket[], steps: Milestone[]): Ticket[] {
  const position = new Map(steps.map((m, index) => [m.title, index]))
  const remaining = new Map(tickets.map((t) => [t.number, t]))
  const rank = (t: Ticket): number =>
    (labelsOf(t).includes(BUG_LABEL) ? 0 : 1) * 1_000_000_000 +
    (position.get(t.milestone?.title ?? "") ?? steps.length) * 1_000_000 +
    t.number
  const ordered: Ticket[] = []
  while (remaining.size > 0) {
    const pending = [...remaining.values()]
    const unblocked = pending.filter((t) => t.blockedBy.every((b) => !remaining.has(b)))
    // a dependency cycle leaves nothing unblocked: release the rest in rank order
    const next = (unblocked.length > 0 ? unblocked : pending).reduce((best, t) =>
      rank(t) < rank(best) ? t : best,
    )
    remaining.delete(next.number)
    ordered.push(next)
  }
  return ordered
}

function milestoneStatus(m: Milestone): string {
  if (m.state === "closed") return "✔ done"
  if (m.closed_issues > 0 && m.open_issues === 0) return "◐ tickets closed: close the milestone or draft more"
  if (m.closed_issues > 0) return "◐ in progress"
  if (m.open_issues > 0) return "○ drafted"
  return "· not drafted"
}

function render(
  milestones: Milestone[],
  issues: Ticket[],
  toValidate: Issue[],
  repoUrl: string,
  date: string,
): string {
  const link = (n: number): string => `[#${String(n)}](${repoUrl}/issues/${String(n)})`
  const links = (ns: number[]): string =>
    [...ns]
      .sort((a, b) => a - b)
      .map(link)
      .join(" ")
  const title = (t: Issue): string => t.title.replaceAll("|", "\\|")

  const epics = byEpic(milestones)
  const steps = epics.flatMap(([, ofEpic]) => ofEpic)
  const nextStep = steps.find((m) => m.state !== "closed")
  const tickets = order(
    issues.filter((t) => !labelsOf(t).includes(MAP_LABEL)),
    steps,
  )
  const pick = tickets.find(isReady)

  const milestoneRow = (m: Milestone): string => {
    const open = issues.filter((t) => t.milestone?.title === m.title && !labelsOf(t).includes(MAP_LABEL))
    const status = `${milestoneStatus(m)}${m === nextStep ? " ← next" : ""}`
    const counts = `${String(m.closed_issues)}/${String(m.open_issues + m.closed_issues)}`
    return `| [${m.title}](${m.html_url}) | ${status} | ${counts} | ${links(open.map((t) => t.number))} |`
  }

  const ticketRow = (t: Ticket, index: number): string => {
    const unblocks = tickets
      .filter((other) => other.blockedBy.includes(t.number))
      .map((other) => other.number)
    const assignees = t.assignees.map((a) => a.login).join(", ")
    return `| ${String(index + 1)} | ${link(t.number)} ${title(t)} | ${t.milestone?.title ?? "—"} | ${statusOf(t)} | ${assignees} | ${links(t.blockedBy)} | ${links(unblocks)} |`
  }

  return [
    "# Roadmap",
    "",
    "<!-- Generated by `node scripts/roadmap.ts` from the GitHub issues and milestones. Do not edit by hand. -->",
    "",
    `_Updated ${date} · ${String(tickets.length)} open tickets_`,
    "",
    "## Milestones",
    "",
    "A milestone is done when it is closed on GitHub. The counts include a wayfinder map, which is not listed as a ticket.",
    "",
    ...epics.flatMap(([epic, ofEpic]) => [
      `### ${epic}`,
      "",
      "| Milestone | Status | Closed/total | Open tickets |",
      "| --------- | ------ | ------------ | ------------ |",
      ...ofEpic.map(milestoneRow),
      "",
    ]),
    "## Tickets",
    "",
    "A ticket comes after every open ticket blocking it; otherwise bugs (label `bug`) first, then by milestone in the order above, then number.",
    "",
    pick ? `Next: ${link(pick.number)} ${title(pick)}` : "Next: nothing ready.",
    "",
    "| # | Ticket | Milestone | Status | Assignee | Waiting on | Unblocks |",
    "| - | ------ | --------- | ------ | -------- | ---------- | -------- |",
    ...tickets.map(ticketRow),
    "",
    "## Needs validation",
    "",
    "Closed tickets the owner still has to check; they block nothing. What to check and the open questions are in [docs/validation.md](docs/validation.md).",
    "",
    ...(toValidate.length > 0
      ? [
          "| Ticket | Milestone |",
          "| ------ | --------- |",
          ...toValidate.map((t) => `| ${link(t.number)} ${title(t)} | ${t.milestone?.title ?? "—"} |`),
        ]
      : ["Nothing to check."]),
    "",
  ].join("\n")
}

const out = process.argv[2] ?? "ROADMAP.md"
const { nameWithOwner, url } = await gh<{ nameWithOwner: string; url: string }>([
  "repo",
  "view",
  "--json",
  "nameWithOwner,url",
])
const [owner] = nameWithOwner.split("/") as [string]
const issues = await gh<Issue[]>([
  "issue",
  "list",
  "--author",
  owner,
  "--state",
  "open",
  "--limit",
  "500",
  "--json",
  "number,title,labels,milestone,assignees",
])
const tickets: Ticket[] = await Promise.all(
  issues.map(async (issue) => {
    const blockers = await gh<{ number: number; state: string }[]>([
      "api",
      `repos/${nameWithOwner}/issues/${String(issue.number)}/dependencies/blocked_by`,
    ])
    return { ...issue, blockedBy: blockers.filter((b) => b.state === "open").map((b) => b.number) }
  }),
)
const toValidate = await gh<Issue[]>([
  "issue",
  "list",
  "--author",
  owner,
  "--state",
  "closed",
  "--label",
  VALIDATION_LABEL,
  "--limit",
  "500",
  "--json",
  "number,title,labels,milestone,assignees",
])
toValidate.sort((a, b) => a.number - b.number)
const milestones = await gh<Milestone[]>(["api", `repos/${nameWithOwner}/milestones?state=all&per_page=100`])

await writeFile(out, render(milestones, tickets, toValidate, url, new Date().toISOString().slice(0, 10)))
console.log(`Wrote ${out} (${String(tickets.length)} open issues)`)

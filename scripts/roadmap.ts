/**
 * Rewrites ROADMAP.md from the GitHub milestones, the open issues and their blocked-by links, and the closed
 * issues that still need validation, read through `gh`. Only issues by the owner of the repo: it is public, and agents
 * read the result.
 * Also writes the version that follows from the milestones to package.json (ADR 0017).
 * Usage: node scripts/roadmap.ts [ROADMAP.md]
 * No dependencies: plain Node runs it, so it needs no installed packages.
 */
import { execFile } from "node:child_process"
import { readFile, writeFile } from "node:fs/promises"
import process from "node:process"
import { promisify } from "node:util"
import { STEP_TITLE, versionOf, withVersion } from "./version.ts"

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
const EPICS = new Map([
  [1, "Reactor"],
  [2, "Secondary loop"],
  [3, "Turbine and generator"],
])
const AFTER = Number.MAX_SAFE_INTEGER

const run = promisify(execFile)

async function gh<T>(args: string[]): Promise<T> {
  const { stdout } = await run("gh", args)
  return JSON.parse(stdout) as T
}

const epicOf = (title: string): number => Number(STEP_TITLE.exec(title)?.[1] ?? AFTER)

const stepOf = (title: string): number => Number(STEP_TITLE.exec(title)?.[2] ?? 0)

function headingOf(epic: number): string {
  if (epic === AFTER) return "After the epics"
  const name = EPICS.get(epic)
  return `Epic ${String(epic)}${name === undefined ? "" : `: ${name}`}`
}

const inOrder = (milestones: Milestone[]): Milestone[] =>
  [...milestones].sort(
    (a, b) => epicOf(a.title) - epicOf(b.title) || stepOf(a.title) - stepOf(b.title) || a.number - b.number,
  )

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

  const steps = inOrder(milestones)
  const epics = [...new Set([...EPICS.keys(), ...steps.map((m) => epicOf(m.title))])].sort((a, b) => a - b)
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

  // The number is the place in the order over all milestones, not within one table
  const ticketRow = (t: Ticket): string => {
    const unblocks = tickets
      .filter((other) => other.blockedBy.includes(t.number))
      .map((other) => other.number)
    const assignees = t.assignees.map((a) => a.login).join(", ")
    return `| ${String(tickets.indexOf(t) + 1)} | ${link(t.number)} ${title(t)} | ${statusOf(t)} | ${assignees} | ${links(t.blockedBy)} | ${links(unblocks)} |`
  }

  const ticketTable = (heading: string, rows: Ticket[]): string[] =>
    rows.length === 0
      ? []
      : [
          `### ${heading}`,
          "",
          "| # | Ticket | Status | Assignee | Waiting on | Unblocks |",
          "| - | ------ | ------ | -------- | ---------- | -------- |",
          ...rows.map(ticketRow),
          "",
        ]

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
    ...epics.flatMap((epic) => {
      const ofEpic = steps.filter((m) => epicOf(m.title) === epic)
      if (ofEpic.length === 0) return [`### ${headingOf(epic)}`, "", "Not split into milestones yet.", ""]
      return [
        `### ${headingOf(epic)}`,
        "",
        "| Milestone | Status | Closed/total | Open tickets |",
        "| --------- | ------ | ------------ | ------------ |",
        ...ofEpic.map(milestoneRow),
        "",
      ]
    }),
    "## Tickets",
    "",
    "A ticket comes after every open ticket blocking it; otherwise bugs (label `bug`) first, then by milestone in the order above, then number. `#` is that order over all tables.",
    "",
    pick ? `Next: ${link(pick.number)} ${title(pick)}` : "Next: nothing ready.",
    "",
    ...steps.flatMap((m) =>
      ticketTable(
        m.title,
        tickets.filter((t) => t.milestone?.title === m.title),
      ),
    ),
    ...ticketTable(
      "No milestone",
      tickets.filter((t) => t.milestone === null),
    ),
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
const version = versionOf(milestones)
await writeFile("package.json", withVersion(await readFile("package.json", "utf8"), version))
console.log(`Wrote ${out} (${String(tickets.length)} open issues) and version ${version} in package.json`)

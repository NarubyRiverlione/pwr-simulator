---
name: roadmap
description: Regenerate ROADMAP.md and report drift. Use after an issue is created, closed, claimed or relabelled (`needs-validation` included), after a blocked-by link or milestone changes, or when the user asks to update the roadmap.
---

# Roadmap

GitHub is the source of truth; `ROADMAP.md` is generated from it. To change the roadmap, change the issue or milestone, then regenerate.

## 1. Regenerate

`node scripts/roadmap.ts`

It also writes the version that follows from the milestones to `package.json` (`docs/adr/0017`).

## 2. Check drift

Report each of these, or that there is none. Fix one only when the user asks.

- An open issue without a milestone.
- An open issue by someone else, which the roadmap leaves out: only its number and author, with the command in `docs/agents/issue-tracker.md`.
- A milestone whose tickets are all closed while the milestone is open.
- A closed ticket without a milestone that belongs to one (`gh issue list --author NarubyRiverlione --state closed --json number,title,milestone`).
- A ticket under "Needs validation" without a section in `docs/validation.md`, or a section whose ticket no longer has the label.
- A difference between the lists under `## Milestones` in `README.md` and the GitHub milestones, which are named `M<epic>.<step> <name>`, or have no number when they come after the epics.
- An epic number that is not in `EPICS` in `scripts/roadmap.ts`.

## 3. Commit

If `git diff ROADMAP.md package.json` shows more than the `_Updated` date, or the roadmap is new, commit those two files alone:

`git add ROADMAP.md package.json && git commit -m "roadmap: regenerate" -- ROADMAP.md package.json`

Otherwise run `git restore ROADMAP.md`. When the version changed, report the old and the new one. Then report the drift and the `Next:` line.

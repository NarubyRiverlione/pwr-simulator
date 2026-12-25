---
name: roadmap
description: Regenerate ROADMAP.md and report drift. Use after an issue is created, closed, claimed or relabelled (`needs-validation` included), after a blocked-by link or milestone changes, or when the user asks to update the roadmap.
---

# Roadmap

GitHub is the source of truth; `ROADMAP.md` is generated from it. To change the roadmap, change the issue or milestone, then regenerate.

## 1. Regenerate

`node scripts/roadmap.ts`

## 2. Check drift

Report each of these, or that there is none. Fix one only when the user asks.

- An open issue without a milestone.
- An open issue by someone else, which the roadmap leaves out: only its number and author, with the command in `docs/agents/issue-tracker.md`.
- A milestone whose tickets are all closed while the milestone is open.
- A closed ticket without a milestone that belongs to one (`gh issue list --author NarubyRiverlione --state closed --json number,title,milestone`).
- A ticket under "Needs validation" without a section in `docs/validation.md`, or a section whose ticket no longer has the label.
- A difference between the lists under `## Milestones` in `README.md` and the GitHub milestones: item `n` of the reactor is the milestone titled `M<n> <name>`, item `n` of an epic is `<epic> M<n> <name>`, and those after the epics are in `AFTER_EPICS` in `scripts/roadmap.ts`.

## 3. Commit

If `git diff ROADMAP.md` shows more than the `_Updated` date, or the file is new, commit that file alone:

`git add ROADMAP.md && git commit -m "roadmap: regenerate" -- ROADMAP.md`

Otherwise run `git restore ROADMAP.md`. Then report the drift and the `Next:` line.

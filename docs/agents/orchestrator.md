# Orchestration

How a coordinator session sends tickets to the devboxes and lands their work. Load the `orchestration` skill first; it has the commands. This file has what is specific to this repo.

## Setup

- The coordinator runs on the laptop, in Orca. The workers run Claude on two paired Orca servers: `DevBox` and `devbox-02`. Use the servers (`--on`), not the SSH targets with nearly the same names.
- Look up the server and repo ids with `orca host list --json` and `orca project setups --environment <id> --json`. The repo id differs per server.
- One ticket per box at a time.
- The laptop's checkout belongs to the owner. The coordinator never switches branches, pulls or commits there. It works in its own worktree with a detached head (`git worktree add --detach <path> origin/dev`) and pushes with `git push origin HEAD:dev`: a worktree on `dev` itself would stop the owner from switching to it.

## Per ticket

1. **Pick**: only when the owner asked to dispatch (Starting work in `CLAUDE.md`). Take the next `ready-for-agent` ticket in `ROADMAP.md` with nothing under "Waiting on". Hold a ticket back if it changes the same files as one that is running.
2. **Brief**: write the spec file (below).
3. **Start**: `git fetch` on the box, then `orca orchestration worker-start --on <server> --worktree new-child --repo id:<repo id> --base-branch origin/dev --name issue-<n>-<slug> --agent claude --setup run --spec-file <file>`. Always pass `--base-branch`: the boxes' own checkouts are on an old `main`. Check that the worktree is on the expected commit.
4. **Claim**: assign the ticket to the owner and run the `roadmap` skill.
5. **Wait**: end the turn; Orca wakes the coordinator. Answer a worker's question when the spec, an ADR or the ticket settles it, otherwise ask the owner. A criterion is never lowered to close a ticket.
6. **Verify**: read the diff, above all changed tests, tolerances and recorded runs, and run the checks under Branches in `CLAUDE.md` on `dev`. Confirm that the ticket is closed, its criteria are ticked and it has the `needs-validation` label.
7. **Record**: put the worker's Check, Questions and Good to know lists in `docs/validation.md`, and run the `roadmap` skill.
8. **Report** to the owner in a few lines, then pick again if the owner asked to dispatch the ready tickets, until none is ready or the owner says stop. Otherwise wait for the owner.

## Brief

A worker sees only the brief and the repo. It contains:

- The ticket number, and that the owner has given the go-ahead, because the global rule is to ask before implementing.
- What to read first: `CLAUDE.md`, `GLOSSARY.md`, the ADRs, the ticket and the spec (#15).
- The commit its worktree must contain, and that Node and pnpm come from nvm.
- The scope: what belongs to this ticket, what belongs to which other ticket, and the modules it builds on.
- If another ticket runs at the same time: which one, which files it changes, any interface both need, and to keep the other's code and tests when rebasing.
- The constraints: tune only **(A)** values, never loosen a check or change a sourced value, re-record a golden run only for an intended change, leave `ROADMAP.md` and `docs/validation.md` alone.
- Landing: the steps under Branches in `CLAUDE.md`, the CRAP report included. Close the ticket only after confirming that the commit is on `origin/dev`.
- The report: commit, result of each check, how each criterion is covered, and the Check, Questions and Good to know lists.
- A last line `Placement: <server> (environment <id>), the user named it.`

## Good to know

- The workers use the devboxes' default model unless the owner names one (`--model`).
- `pnpm test` includes the golden and edge suites. Running all of them at once has caused timeouts on DevBox; there, run them one after another.
- Remove the `coverage/` folder before `pnpm crap`: the tool can reuse old coverage from `pnpm test` and then gives wrong scores.
- The boxes have no display. Both have a headless Chromium for a look at the board, installed by Playwright in `~/.cache/ms-playwright`.

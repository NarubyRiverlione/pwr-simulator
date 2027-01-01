# Orchestration

How a coordinator session sends tickets to the devboxes and lands their work. Load the `orchestration` skill first; it has the commands. This file has what is specific to this repo.

## Setup

- The coordinator runs on the laptop, in Orca. The workers run Claude on three paired Orca servers: `DevBox`, `devbox-02` and `t3os-01`. Use the servers (`--on`), not the SSH targets with nearly the same names.
- Look up the server and repo ids with `orca host list --json` and `orca project setups --environment <id> --json`. The repo id differs per server.
- One ticket per box at a time.
- The laptop's checkout belongs to the owner. The coordinator never switches branches, pulls or commits there. It works in its own worktree with a detached head (`git worktree add --detach <path> origin/dev`) and pushes with `git push origin HEAD:dev`: a worktree on `dev` itself would stop the owner from switching to it.

## Per ticket

1. **Pick**: only when the owner asked to dispatch (Starting work in `CLAUDE.md`). Take the next `ready-for-agent` ticket in `ROADMAP.md` with nothing under "Waiting on". Hold a ticket back if it changes the same files as one that is running.
2. **Brief**: write the spec file (below).
3. **Start**: `git fetch` on the box, then `orca orchestration worker-start --on <server> --worktree new-child --repo id:<repo id> --base-branch origin/dev --name issue-<n>-<slug> --agent claude --setup run --spec-file <file>`. Always pass `--base-branch`: the boxes' own checkouts are on an old `main`. Check that the worktree is on the expected commit.
4. **Claim**: assign the ticket to the owner and run the `roadmap` skill.
5. **Wait**: end the turn; Orca wakes the coordinator. Answer a worker's question when the spec, an ADR or the ticket settles it, otherwise ask the owner. A criterion is never lowered to close a ticket.
6. **Verify**: read the diff, above all changed tests, tolerances and recorded runs, and run the checks under Branches in `CLAUDE.md` on `dev`. Confirm that the ticket's criteria are ticked. Then wait for the edge run of the push (`gh run list --workflow edge.yml --branch dev`, `gh run watch <id> --exit-status`) and close the ticket as under Closing tickets in `CLAUDE.md`. A run can be replaced by that of a later push, which covers it. If the run fails, leave the ticket open and report to the owner.
7. **Record**: put the worker's Questions in `docs/raise_questions.md` and its Good to know in a comment on the ticket, and run the `roadmap` skill.
8. **Report** to the owner in a few lines, then pick again if the owner asked to dispatch the ready tickets, until none is ready or the owner says stop. Otherwise wait for the owner.

## Brief

A worker sees only the brief and the repo. It contains:

- The ticket number, and that the owner has given the go-ahead, because the global rule is to ask before implementing.
- What to read first: `CLAUDE.md`, `GLOSSARY.md`, the ADRs, the ticket and the spec (#15).
- The commit its worktree must contain, and that Node and pnpm come from nvm.
- The scope: what belongs to this ticket, what belongs to which other ticket, and the modules it builds on.
- If another ticket runs at the same time: which one, which files it changes, any interface both need, and to keep the other's code and tests when rebasing.
- The constraints: tune only **(A)** values, never loosen a check or change a sourced value, re-record a golden run only for an intended change, leave `ROADMAP.md` and `docs/raise_questions.md` alone.
- Landing: the steps under Branches in `CLAUDE.md`, the CRAP report included. Of the scenarios the box runs golden, and only the edge files the ticket adds or changes. Confirm that the commit is on `origin/dev`, tick the criteria and leave the ticket open: the coordinator closes it.
- The report: commit, result of each check, how each criterion is covered, and the Questions and Good to know lists.
- A last line `Placement: <server> (environment <id>), the user named it.`

## Good to know

- The workers use the devboxes' default model unless the owner names one (`--model`).
- Running all suites at once has caused timeouts on DevBox; run `pnpm test` and `pnpm test:sim:golden` one after another.
- The boxes have no display. All have a headless Chromium for a look at the board, installed by Playwright in `~/.cache/ms-playwright`.

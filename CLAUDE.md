# PWR Simulator

Planning phase: decisions, no code apart from tooling in `scripts/`. Browser only.

- **Stack** (planned, as in `../steamboiler`): pnpm, Node 24+, React, TypeScript, Vite, Vitest, the same eslint and prettier setup.
- **Layout** (planned): app at the repo root, with `src/`, `sim/` (headless `tsx` runner), `scripts/` (tooling) and `docs/{adr,agents,dev,plant,research}`. The engine lives in `src/engine/`, without React (ADR 0001).

- **Scope**: the MVP is the primary loop and a simple steam generator (`docs/adr/0002`), with its own physics. It is independent of `../steamboiler` and `../ReactorSim` (the RBMK plan).

## Roadmap

`ROADMAP.md` is generated from GitHub. After creating, closing, claiming or relabelling an issue, or changing a blocked-by link or milestone, run the `roadmap` skill. A new ticket gets its milestone at creation.

## Agent skills

### Issue tracker

GitHub Issues through `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels, each named as its role. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.

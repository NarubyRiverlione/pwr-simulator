# Prototypes

Two alternative looks of the plant, kept to look back at. They are not the board of the simulator, and are not built into the published site.

| Prototype | With `pnpm dev` at | Described in |
| --- | --- | --- |
| Turn switches on a painted steel desk, page "Steam generation" only | `/prototypes/turn-switches/` | [turn-switches-and-steel-desk.md](../docs/prototype/turn-switches-and-steel-desk.md) |
| Computer console | `/prototypes/console/` | [computer-console.md](../docs/prototype/computer-console.md) |

Both start at 100 % power and run on the engine in `src/engine/`.

**This is throwaway code.** Lint, type check, tests and coverage leave it out, so a change in `src/` can break it unnoticed. Nothing in `src/` may import from here. What is wanted for the simulator is built anew in `src/`, with tests.

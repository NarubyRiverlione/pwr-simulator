# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 are in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35), each with a suggestion. New ones are listed here.

- **Q34.2** `pnpm sim:view` without a name lists the scenarios; steamboiler runs a default one. Do you want a default?
  - Suggestion: no, the list is more useful.
- **Q34.3** The period graph has no setpoint lines: the 30 s withdrawal block and the 15 s scram are not in the engine's setpoint table (`limits.ts`). Move them there?
  - Suggestion: yes, as a small ticket.
- **Q34.4** On a slow machine the edge scenario `pressure-control-off` takes about 30 s, its time limit, and failed once on devbox-02. Make a ticket to speed it up?
  - Suggestion: yes, together with `rhr-too-hot`, which takes 105 of its 120 s there.

## To check per ticket

### #36 Land the owner's test branch

- Check: decay heat reads "0 %" after loading cold shutdown.
- Good to know: in the CRAP report, `step` and `move` in `src/engine/rods/drive.ts` (18 and 10) and `send` in `src/engine/engine.ts` (17) are above the threshold of 6 through complexity alone; they are fully tested. `block` in `drive.ts` is just above it (6.04).

### #37 CRAP script, and every method at 6 or less

- Check: do the split methods read well? Mainly `send` in `src/engine/engine.ts` and `step` in `src/engine/rods/drive.ts`.
- Good to know: the tool cannot measure 19 small methods in `src/`; they were unmeasured before too.

### #34 Scenario reports with graphs

- Check: `pnpm sim heat-up`, then `pnpm sim:serve`, and open the address it prints.
- Check: `pnpm sim:view scram-restart`. Drag around 48:00 to zoom in on the scram, double-click to zoom out. Zooming with a real mouse has not been tested.
- Good to know: `pnpm sim <preset> <seconds>` is gone; it is now `pnpm sim <name>`.
- Good to know: setpoint labels overlap where the lines are close together, such as on the power graph.
- Good to know: in the CRAP report, `runScenario` (10), `check` (8) and `play` (7) in `sim/scenario.ts` are above the threshold of 6, all fully tested.

## Not tested yet

- One continuous run from cold shutdown to full power: each scenario starts from its own preset ([#38](https://github.com/NarubyRiverlione/pwr-simulator/issues/38)).
- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.

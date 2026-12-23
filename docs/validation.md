# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35). New ones are listed here.

### #29 End of a session

- **Q29.4**: acknowledging an alarm after the end adds a log entry, which then shows among the last ten on the panel. Keep it, or stop the list at the entry for the end?
- **Q29.5**: "Choose another" shows the two other presets as buttons inside the panel. Is that right?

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

### #29 End of a session

- Check: the panel and the folded bar. Only the worker has looked, in headless screenshots at 1600×900. The quick way there: load hot standby, switch pressure control off and play at 300× (choose it again after each alarm). It ends at about 06:15 plant time.
- Good to know: after an end by boiling, the margin to boiling reads "-0.0 K" ("-0 K" on the overview).
- Good to know: the header still highlights the last playback speed, although playback is refused after the end.
- Good to know: letting go of the rod lever after the end, or leaving the reactor page with the latch on, puts the refusal on the status LCD.
- Good to know: cold shutdown with pressure control and residual heat removal off also ends by boiling, at 50 °C after about 24 h, with the pressure down to 0.12 bar. That is physically odd for a primary loop.

### #14 Publish to GitHub Pages

- To publish: commit the new `public/favicon.ico` (otherwise the old one ships), set Settings → Pages → Source to "GitHub Actions", then merge `dev` into `main` through a pull request.
- Check: the first workflow run under Actions. It has never run; only its steps have been run by hand.
- Check: the board and the favicon at https://narubyriverlione.github.io/pwr-simulator/.
- Good to know: `pnpm dev` and `pnpm preview` now serve the app under `/pwr-simulator/`.
- Good to know: `CLAUDE.md` lists `docs/dev/`, which does not exist.

## Not tested yet

- One continuous run from cold shutdown to full power: each scenario starts from its own preset ([#38](https://github.com/NarubyRiverlione/pwr-simulator/issues/38)).
- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.

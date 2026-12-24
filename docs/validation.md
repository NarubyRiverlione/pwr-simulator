# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35). New ones are listed here.

### #41 Edge scenarios well within their time limit

- **Q41.1**: `rhr-too-hot` has no shorter run. Only hours of heating from cold reach the refusal for temperature; in hot standby the pressure refuses first. So the whole run is now made in four test files, one per playback speed, side by side. Each stays well under half of the limit, but together they cost more computing time (8 runs of 7.5 hours of plant time, was 5), and `pnpm test` as a whole did not get faster (181 to 185 s before, 188 and 203 s after, on DevBox). Keep it?

### #40 Period setpoints on the graph

- **Q40.1**: on the period graph in the report, the lines at 15 s and 30 s are only about 4 pixels apart. Give that graph another axis, narrower or logarithmic, so that they are further apart?

### #29 End of a session

- **Q29.4**: acknowledging an alarm after the end adds a log entry, which then shows among the last ten on the panel. Keep it, or stop the list at the entry for the end?
- **Q29.5**: "Choose another" shows the two other presets as buttons inside the panel. Is that right?

## To check per ticket

### #41 Edge scenarios well within their time limit

- Check: `rhr-too-hot` is split into `sim/edge/rhr-too-hot-{1,10,60,300}x.test.ts` with a shared `rhr-too-hot.ts`. The runner option `compareSpeeds` also takes a list of speeds.
- Good to know: longest times in the full test run on DevBox: `pressure-control-off` 24 to 25 s before, 12 s after (limit 30 s); `rhr-too-hot` 73 to 98 s before, 38 to 43 s after (limit 120 s). It was not measured on devbox-02, where the failure was seen.
- Good to know: `pressure-control-off-short` is a new name in the `pnpm sim` list.
- Good to know: in the CRAP report, `runScenario` (11), `check` (8) and `play` (7) in `sim/scenario.ts` are above the threshold of 6, all fully tested.

### #40 Period setpoints on the graph, and a default scenario to view

- Check: `pnpm sim:view` without a name. It shows the approach to critical; look at the two setpoint lines on the period graph.
- Check: on all graphs, a setpoint label with no room above its line now goes under it.
- Good to know: the default of `sim:view` has no automatic test; the worker tried it by hand.
- Good to know: in the CRAP report, `beyond` in `src/engine/protection/limits.ts` (7.2) is above the threshold of 6.

### #38 Golden scenario from cold shutdown to full power

- Check: `pnpm sim:view start-up`. Do the curves look believable? Rods come out from 13.7 h, critical at 14.4 h, full power at about 15 h.
- Good to know: no alarm at all on the way. The smallest margin to boiling is 18.9 K, with the alarm at 15 K.
- Good to know: pressure dips to about 153.5 bar at full power, with the low alarm at 150 bar.
- Good to know: the step from heat-up to approach is only tested in the long run, which is stepped once. The playback speeds are compared from hot standby to full power.
- Good to know: the golden suite takes about 5 s longer on DevBox (57 s to 62 s).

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

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.

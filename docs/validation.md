# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35). New ones are listed here.

### #45 Spray needs a running reactor coolant pump

- **Q45.1**: in the reference plant only the cold legs of loops 2 and 3 feed the spray. Here any one running pump gives spray, as you decided in Q24.1. Keep it?

## To check per ticket

### #54 Preset dropdown and power presets

- Check: the "Preset" button in the header: open, choose, close with Escape and a click outside.
- Check: load 1 %, 10 % and 100 % power. Do temperatures, rod positions and lamps look right for that power?
- Good to know: at 10 % only the source range is blocked; block the other two yourself once above 10 %.

### #31 Owner playthrough

- Check: play from cold shutdown to full power on the board. Closed before this was done: the owner reached 40 % power and does the full test later.
- Check: what the playthrough turns up becomes new issues; #49 to #53 came out of it so far.
- Good to know: `main` lacked #38 to #48 when this was closed, so play the version on `dev` or merge `dev` to `main` first.

### #52 Source range off while it is blocked

- Check: load the critical preset. The source range reads "OFF" with a grey scale, without needle or bands. Does grey read as off?
- Check: the source range LCD is a little wider now, so that "OFF" does not move the other readings.
- Good to know: the test for the block that drops out by itself does not count the bands on the board, and its comment wrongly says that there is no yellow zone then. The zone does come back; a test of #50 covers that in the engine.

### #51 Small reactor power as a plain number

- Check: the reactor power during a startup, on the reactor panel and the overview. It reads "0 %" below 0.00001 % (A), then a plain number such as "0.000078 %".
- Check: the intermediate range gauge, new since the ticket was written, has the same format, as it reads the same power.
- Good to know: the worker checked that the longest reading fits its LCD by putting the text in the page, not by running the plant to that power.

### #50 Block points on the scales, intermediate range gauge

- Check: the yellow zones on the source range, the intermediate range and the reactor power, from the point where the scram can be blocked up to its red band. On the intermediate range the zone is narrow: 10 to 25 % on a scale of eight decades.
- Check: the layout of the neutron readings, now that there is one more gauge.
- Check: block a startup scram. Its red band and yellow zone go, and come back when the block is removed.
- Good to know: on a window 900 pixels wide the core display runs over the edge of its plate. This ticket did not touch that part.
- Good to know: in the CRAP report, `beyond` in `src/engine/protection/limits.ts` (7.2) is above the threshold of 6. It was before too.

### #53 Estimate of the electrical output

- Check: "Electrical output (estimate)" below "Steam flow" on the overview, at power. The worker saw it only at 0 MWe, in cold shutdown.
- Good to know: it reads about 1170 MWe an hour after reaching full power, and 1200 MWe once the decay heat has built up.
- Good to know: it is worked out from the heat that goes into the steam generators. While power changes, that differs a little from the heat leaving with the steam.
- Good to know: 0.35 and the 15 % power from which the generator is on the grid are assumed values (A).

### #49 ρ on the reactivity reading, decay heat on the RHR plate

- Check: "Reactivity ρ" on the reactor panel, and "Decay heat" on the residual heat removal plate of the primary loop panel, above the lamps and buttons.
- Check: on a screen 1280 pixels wide the neutron readings still wrap, with the reactor period on a second row.
- Good to know: decay heat still reads in scientific notation when it is very small, such as "4.9e-10 %" in cold shutdown. #51 changes only the reactor power.
- Good to know: "Heat stored" can read "-0.0 GJ" in cold shutdown. It did so before this ticket.

### #48 Remove the edge scenario for residual heat removal while too hot

- Check: ADR 0009 no longer names the scenario, in the list of edge scenarios and in the paragraph on playback speeds.
- Good to know: a short unit test (`src/engine/rhr.test.ts`) now covers the refusal at 177 °C.
- Good to know: `pnpm test` went from 195 s to 184 s on devbox-02, measured once each.
- Good to know: in the CRAP report, `runScenario` (10), `check` (8) and `play` (7) in `sim/scenario.ts` are above the threshold of 6, all fully tested.

### #47 Logarithmic axis for the period graph in the report

- Check: the period graph in `pnpm sim:view`, and in `pnpm sim:view start-up`, whole and zoomed in. Are the 15 s and 30 s lines and their labels clear?
- Check: zoom the power graph in to a narrow stretch. Logarithmic axes now also get marks between the decades when fewer than two decades are in view; that goes for the count rate too.
- Good to know: over the full range the axis itself marks only 100 and 1000; the setpoint labels give 15 and 30.
- Good to know: in `start-up` the period only moves in the last two of the sixteen hours, so zoom in to see it.

### #45 Spray needs a running reactor coolant pump

- Check: with all pumps off, the spray on the primary loop panel reads 0 %, also at a high pressure. Only the relief and safety valves then limit it.
- Check: the research in `docs/research/pressurizer-spray.md`. That there is no spray at all without a pump follows from its sources, but none of them says it in so many words.
- Good to know: a pump that is switched off and coasts down gives no spray. No source settles that.
- Good to know: the real plant then uses auxiliary spray from the charging system, which the simulator does not have.
- Good to know: Callaway's safety report gives 900 gpm as the maximum spray flow; `reference-plant.md` and the simulator keep 840 gpm.

### #44 Scale with bands for the reactor period

- Check: the period scale on the reactor panel, in hot standby and in the critical preset with rods going out. An infinite or negative period sits at the long, green end.
- Check: in the critical preset the neutron readings wrap to three per row, because the source range value is wider, so the period moves to a second row. Is that good enough?
- Good to know: the needle in the red band is only covered by tests. On the board the block at 30 s stops the withdrawal first.

### #43 Leave playback and selection entries out of the event log

- Check: pause, change the playback speed and select rods, then open the event log. None of these has an entry; the entry for a movement names the rods.
- Good to know: the entries for the rod speed and the lever latch stay.

### #42 Refuse the scram reset while a cause stands

- Check: at power, press the manual scram, take the source range block off and reset as soon as the rods are in. The status LCD shows "Scram reset refused: source range high". Nobody has looked at it in a browser; long names, such as "power range high, low setting", wrap.
- Good to know: the example in the ticket does not happen by itself. The source range block comes off at about 10⁴ counts/s, already below the scram at 10⁵, so it takes removing the block by hand.
- Good to know: when several conditions stand, only the first is named.

### #41 Edge scenarios well within their time limit

- Good to know: longest times in the full test run on DevBox: `pressure-control-off` 24 to 25 s before, 12 s after (limit 30 s). The other slow scenario, `rhr-too-hot`, is gone since [#48](https://github.com/NarubyRiverlione/pwr-simulator/issues/48).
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

### #29 End of a session

- Check: the panel and the folded bar. Only the worker has looked, in headless screenshots at 1600×900. The quick way there: load hot standby, switch pressure control off and play at 300× (choose it again after each alarm). It ends at about 06:15 plant time.
- Good to know: after an end by boiling, the margin to boiling reads "-0.0 K" ("-0 K" on the overview).
- Good to know: the header still highlights the last playback speed, although playback is refused after the end.
- Good to know: letting go of the rod lever after the end, or leaving the reactor page with the latch on, puts the refusal on the status LCD.
- Good to know: cold shutdown with pressure control and residual heat removal off also ends by boiling, at 50 °C after about 24 h, with the pressure down to 0.12 bar. That is physically odd for a primary loop.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.

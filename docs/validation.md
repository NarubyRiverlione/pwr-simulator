# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35), those of #76, #78 and #79 in ADR 0007 and ADR 0013, those of #86, #90, #91 and #93 in #97, #100, #99 and #98, those of #102 in ADR 0014, that of #104 in #111, that of #103 in [#112](https://github.com/NarubyRiverlione/pwr-simulator/issues/112), and those of #105 in ADR 0014, with one part left for M2.3 in ADR 0012. Those of #115, #116, #118, #119 and #120 are answered under their Good to know. New ones are listed here.

- **Q121.1** The reference card "Heat-up" stays at eight steps, as more do not fit on the page "Primary loop". To make room for the two feedwater steps, the cooling water and vacuum pumps became one step ("Cooling water and vacuum on"), and so did the condensate pump and the deaerator heating. The check "Cooling water flow 51.5 m³/s" went. Is that fine?
- **Q133.1** The annunciator tile "Condenser pressure high" fits in three lines. Is that fine?
- **Q128.1** The golden test `scram-restart` takes 40 s alone, and passes its 120 s limit when all tests run together on devbox-02. Raise the limit?
- **Q130.1** A feedwater valve in manual loses its opening on both pump trips. The table of ADR 0016 names the valve only for the trip on high level. Is both right?
- **Q130.2** The knob of the feedwater valve is refused while the trip on high level stands. Is that right?
- **Q130.3** The warning comes only if a trip stops a running pump it acts on: the trip on deaerator level with only the start-up feed pump running gives none. Is that right?
- **Q130.4** A second cause while the warning stands does not change the cause shown, as for a scram. Is that right?
- **Q131.1** A low level puts the flow of the start-up feed pump back to automatic also for a pump started from STANDBY that the operator then took to manual. ADR 0016 names this for ON only. Keep it?
- **Q131.2** There is no hysteresis at 11.5 %: a level hovering there puts a manual flow back to automatic at each new drop. Keep it?
- **M2.5** During the complete run: is there too much sitting and waiting? If so, which controls should start in manual instead of automatic: the steam generator level, the bypass, the deaerator, the pressurizer pressure? Epic 3 is by hand from the start (ADR 0012).
- **M2.6** ([#141](https://github.com/NarubyRiverlione/pwr-simulator/issues/141)) The six questions on the random history at the start, in section 6 of the [xenon research](research/xenon.md).

## To check per ticket

### #75 Free steam pressure, held by the bypass valve

- The new page "Steam generation" at 1920 and 1280 px: steam pressure and flow, with feedwater flow and a placeholder for the feedwater pumps below, in the first column; the bypass valve with its opening, and the room on the bypass below it, in the second, with red on the heat scale from the bypass limit; the third has placeholders for the turbine speed and the turbine valve.
- The overview: steam pressure and steam flow above the steam generator, and the bypass valve with its opening. The valve opens the new page.
- 10 % power: 76.3 bar, steam flow about 158 kg/s and the bypass 21 % open, all steady.
- Raise power from critical to about 30 %: the pressure rises to about 77.7 bar on the way, then returns to 76.3 bar, with the coolant average at about 298.5 °C.

Good to know:

- After a scram from 30 % the bypass closes with a lag. The coolant dips to about 289.1 °C and the primary pressure to 139 bar (147 bar before). The low temperature shut-off of #77 acts below 289.4 °C, so it will act there; ADR 0013 asks for that.
- Hot standby comes about half an hour later in a heat-up, after about 14.5 hours, with the colder feedwater of #81: filling the steam space evaporates about 16 t of water. The heat-up scenario runs 15 hours instead of 14.5; its checks are unchanged.
- The hidden 100 % preset no longer holds steady, as the bypass takes 40 %. That check is parked until epic 3. The test of the scram at 109 % now starts from this preset.
- Until #78 nothing limits the steam pressure once the bypass is fully open.
- Recorded anew: `hold-presets`, `approach-to-critical`, `dilute-to-critical`, `raise-power`, `scram-restart`, `heat-up` and `start-up`. The closing comment gives the reason for each; no tolerance changed.
- `raise-power` got a time limit of 120 s, as its scripted operator moves the rods more often and the run takes longer.
- CRAP above 6: `runScenario` 10, `check` 9, `play` 7, `Board` 7 and `Scale` 7. The methods of `Overview` got no score.

### #76 Operate the bypass valve

- On the Steam generation page, switch between Automatic and Manual: the valve does not jump, also when the pressure is far from the setpoint.
- Turn the knob by dragging it sideways, and with the arrow keys once it has the focus. Does it feel right? It moves as fast at 60× as at 1×, and springs back to HOLD.
- 10 % power, Manual, open the bypass from 21 to 30 %: reactor power rises to about 13.5 % with no rod moved, and the coolant average falls from 294 to about 291.6 °C.
- Hot standby, lower the setpoint to 74 bar: pressure and coolant temperature follow.

Good to know:

- There is one knob: it works on the setpoint in automatic and on the opening in manual, as only that one moves the valve.
- A full turn changes the setpoint by 8 bar/s and the opening by 16 %/s (A). The speed goes with the square of the turn, so a small turn is fine.
- A turn of the knob gives one line in the event log, with the value where it ended.
- Lowering the setpoint by much at once cools the plant fast enough for the alarm "Pressurizer pressure low".
- New recorded runs: `steam-by-hand` and `lower-setpoint`. No existing one changed.
- At cold shutdown the heat to the steam generators can show "-0.0 %".
- The worker saw SCRAM wrap at 1280 px with the "Cold shutdown" preset. In Chrome on the Mac it stays on the first row on every page.
- CRAP above 6: `keyDown` 9, `control` 7, and unchanged `approachByDilution` 10 and `Board` 7. `Knob` and `seconds` got no score.

### #77 Low temperature shut-off of the bypass valve

- 10 % power, Manual, open the bypass to 60 %: after about 34 s the valve shuts by itself and stays at 0 %, also once the coolant is warm again. The first alarm on the way puts the playback speed back to 1×.
- Cold shutdown: the status LCD names the condenser first, "CONDENSER NOT COOLED" and then "NO VACUUM". Once there is a vacuum it says "BYPASS SHUT OFF: COOLANT COLD", without an alarm, and the lamp beside the override says the same.
- With a vacuum and a cold coolant, for example hot standby cooled down below 289.4 °C, switch "Low temperature override" on: the lamp says "Limited to 25 %", and the knob stops there in manual.
- Hot standby, override on, lower the setpoint step by step: the plant cools down until residual heat removal can take over, after about 2 hours and 20 minutes in the scenario.

Good to know:

- Known limitation, kept by the owner and noted in ADR 0013: with the override on, in automatic, at 10 % power and a setpoint of 60 bar, the valve swings between a quarter and fully open. It does not happen shut down or at 70 bar.
- With the bypass shut off and heat arriving, "Room left" goes below zero and the steam pressure rises to the steam relief valves.
- `scram-restart` is recorded anew with the owner's approval: after the scram the bypass is shut off from 51 to 218 s. `cool-down` is a new recorded run. No other changed.
- The cooldown gives one alarm, "Pressurizer pressure low", as the pressure follows its setpoint down.
- CRAP above 6: `control` in `src/engine/bypass.ts` 7, and the unchanged `approachByDilution` 10.

### #93 Knob: one step per key press

- Tap an arrow key on the knob: the setpoint changes by 0.1 bar and the opening by 1 %, at once. Five taps give five steps.
- Hold an arrow key for 4 s: the value goes on from that step and speeds up as before.
- Override on with a cold coolant, in manual: a tap up at 25 % changes nothing.

Good to know:

- The travel of a held key counts from 0.2 s (A). A press stays one step up to about 0.4 s on the setpoint and 1.2 s on the opening.
- With the bypass shut off, a tap up now shows the refusal on the status LCD at once.
- Dragging by touch was not tried in a browser; its tests are unchanged.
- The test "keeps running into the hot range as the pressure follows" in `src/engine/primary.test.ts` can pass its 30 s limit when measured for coverage on a slower machine. The full `pnpm test` passed on the laptop.
- No recorded run changed. CRAP above 6: `keyDown` 9, as before.

### #79 Bypass alarms

- Reactor page: "Room on the bypass" is gone. "Boron" stands beside "Coolant" at 1920 px and on the left at 1280 px. The heat scale, yellow from 80 % of the bypass limit and red from the limit, is on the steam generation page.
- Raise power slowly past 44 %: "Bypass near its limit" comes on at about 36 %, "Bypass at its limit" at about 45 % and "Steam relief valve open" at about 47 %.
- Overview: a lamp at the bypass valve lights yellow with either alarm.
- The annunciator has fourteen tiles: one row at 1920 px, two rows when unfolded at 1280 px. #91 will rearrange it.

Good to know:

- In the scenario the reactor settles at 49.9 % and 79.1 bar, with the safety valves shut and no scram.
- During the known swing around the shut-off temperature (ADR 0013) both alarms come on about 40 times in 20 minutes.
- The bypass limit reads the feedwater enthalpy from a table, within 0.01 kJ/kg: without it every engine step took 25 % longer. Nothing in the plant follows from it.
- No recorded run changed. The list of alarms of `cool-down` did.
- CRAP above 6: the unchanged `approachByDilution` 10, and `Scale` 7.

### #84 board.css split by panel

- Nothing should look different: a look at the four pages, a reference card, the preset menu, the event log and a session end, at 1920 and 1280 px.

Good to know:

- `src/board/board.css` now holds only the list of imports; the styles are in `src/board/styles/`. A new panel needs one new file and one line in `board.css`.
- The worker compared 94 states at each width, and the coordinator repeated it for the four pages with two presets, the preset menu, a card and the event log: no style differs. The built stylesheet has the same 176 rules.
- Knip does not read CSS, so an `@import` of a missing file is not found by `pnpm lint:ci`.

### #86 Reference card: why the bypass limit varies

- Steam generation page, "?" on "Room on the bypass": the card opens over the turbine placeholders and leaves the bypass controls, the knob and the readings free, at 1920 and 1280 px. #114 moved it off the controls of the steam relief valve.
- The text of the card: is it clear and short enough?
- The card stays open when a preset is loaded and closes when you leave the page.

Good to know:

- A test compares the figures on the card with the engine, so a later change of the bypass or the feedwater is noticed. The page is `docs/plant/bypass-limit.md`.
- At 1280 px the open event log covers the bottom of the card.
- With the annunciator unfolded at 1280 px the page scrolled to show the whole card; #91 removes the folding.
- CRAP above 6: `Board` 7, fully covered by tests.

### #91 Annunciator: a row of red alarms, and the warnings in a panel

- Every page: the four red alarms in the header, "All" and "Acknowledge" on the right. "All" opens the warnings over the page, a row per system, and nothing on the page moves.
- With a new warning, "All" flashes yellow with the panel open and closed. A red alarm does not light it.
- The tooltip of a tile gives the full name, with the cause of a scram.
- The place of each warning. Reactor: short period, coolant cold, power high, neutrons rising. Primary loop: pressure low, pressure high, flow low. Steam generation: bypass near limit, bypass at limit, steam relief open.

Good to know:

- You chose tiles of 117 × 46 px over a row as low as the folded one, so the header is 16 px higher than it was folded. At 1920 px it is lower than it was unfolded.
- The text on the tiles is 12.8 px instead of 13.6 px, so that it also fits in the fallback fonts.
- The panel stays open until "All" is pressed again, also on another page. The event log lies over it.
- The glossary now tells **Alarm** (red) and **Warning** (yellow) apart. The engine and the event log still call both alarms.

### #90 Heat-up reference card and a warning for RHR left on

- Primary loop page, "?" on "Pressure": the card with the four steps, step 3 "RHR off" marked in yellow. Is the text clear?
- Cold shutdown, start the four pumps: with the fourth the horn sounds, the playback speed goes back to 1×, "All" flashes, "RHR on" lights in the warnings panel and the lamp at residual heat removal on the overview. "RHR off" ends it.

Good to know:

- Who follows the card gets the warning at step 2 and ends it at step 3, as the ticket asks.
- A cooldown that takes RHR into service with four pumps running raises it too, and it stays lit. #113 changes that.
- The event log and the tooltip say "RHR on, no heat-up", the tile "RHR on".
- A test compares the figures on the card with the engine. The page is `docs/plant/heat-up.md`.
- No recorded run changed by this ticket. The expected warnings of `heat-up`, `start-up` and `cool-down` did.
- CRAP above 6: `Board` 7, fully covered by tests.

### #89 Delta T reading and overpower delta T scram

- Primary loop page: "Delta T" after "Cold leg", with a scale from 0 to 50 K, yellow from 33.7 K and red from 35.6 K.
- Preset 1 %, stop all pumps and withdraw rods in short pulls: the warning "Delta T high" and then the scram "overpower delta T". Seen at 8.9 % with the power rising; held at about 5 % delta T stays near 28 K.
- The warning lights "Delta T high" in the primary loop row of the warnings panel, and the lamp at the reactor on the overview.

Good to know:

- Delta T at full power and full flow is 32.7 K in the engine, not the 35 K the ticket expected. So the warning is at 33.7 K and the scram at 35.6 K, where it expected 36 and 38 K. The percentages are those of the ticket.
- The warning clears at 102 % (33.4 K), like "Power high". The ticket did not name a clearing point.
- After all pumps trip at full power, delta T peaks at 33.7 K after 4 s and never refuses the scram reset. Only the rods do, until they are in.
- The closest existing scenario is `hold-power-100`, 1.0 K below the warning. No recorded run changed.
- CRAP above 6: the unchanged `approachByDilution` 10 and `Scale` 7.

### #100 Reference card "Heat-up" over the empty part of the desk

- Primary loop page, "?" on "Pressure", at 1920 × 1080 and 1280 × 720: the card opens below the lamps of "Pressurizer", covers no reading, lamp or button, and is whole in the window.

Good to know:

- At 1280 × 720 only 6 px were left below the card; #112 made it lower. A browser with wider fonts wraps the header and then cuts it off at the bottom, over the "RHR on" button.
- With the Tab key, the close button now comes after the controls of "Pressurizer" and no longer right after the "?" button. Closing puts the focus back on the "?" button.

### #87 Reference card: scram and block limits

- Reactor page, "?" on "Protections", at 1920 and 1280 px: the ten scrams with their limits, the four withdrawal blocks and the rule for the scram reset. Is it clear and complete?
- With the card open, the Block buttons, the scram reset and rod control are free and work.

Good to know:

- The card is over the neutron readings and the core display. At 1280 × 720 it is whole in the window.
- "Overpower delta T" of #89 is the tenth scram.
- A test compares every limit and block point with the engine, and fails when a scram is added that the card does not list. The page is `docs/plant/protections.md`.
- To what each withdrawal block applies is fixed text, checked by reading the engine and not by a test.

### #101 Condenser cooled by four cooling water pumps

- Page "Secondary loop" at 10 % power: 23 mbar, 15 °C and 51.5 m³/s, with the air of #102. Stop the pumps one by one: the pressure rises to 31 mbar with one left. With the last one the lamp reads "Bypass shut off" and the status "BYPASS SHUT OFF: CONDENSER NOT COOLED".
- Overview: the steam line ends in the condenser, with its pressure. A click on it opens the page.
- Primary loop page, "?" on "Pressure": the heat-up card has a new step 3, start the four cooling water pumps. RHR off is now step 4.

Good to know:

- The sea takes the full enthalpy of the steam less what the condensate keeps. That gives the pressures of the ticket.
- Without cooling water nothing condenses in the model: after the last pump stops, the pressure stays where it was and does not rise. The bypass has then already shut.
- The water in the condenser is one temperature, that of the last condensate, and does not cool without new steam. #105 takes it over.
- Scenario `cooling-water-lost`, about 30 % power: 25, 29, 36 and 69 mbar. The relief valves cannot take all the steam, so the first step of the safety valves opens too and stays open. The reactor settles at 26.6 % without a scram.
- The lamp of the condenser on the overview has no alarm yet; that comes with #103.
- No recorded run and no expected value of a golden or edge run changed.
- CRAP above 6: `approachByDilution` 10, `Board` 8, `control` and `Scale` 7. `Overview`, `lamp` and `link` got no score, as the tool could not match their coverage.

### #104 Steam relief valves by hand

- Steam generation page, plate "Steam relief valve" at the top of the third column, at 1920 and 1280 px: in automatic the line "Opens by itself from 78.6 bar", in manual the knob.
- Hot standby, switch to manual and open the valve: steam pressure and coolant temperature fall, and the lamp and the alarm "Steam relief valve open" come on.
- Back to automatic below 78.6 bar: the valve shuts at once.

Good to know:

- The alarm of a valve opened by hand sets the playback speed back to 1×, as every new alarm does.
- The valve has no travel time, by hand or in automatic.
- No recorded run and no expected value of a golden or edge run changed.
- CRAP above 6: `control` and `Scale` 7, both not changed in what they do.

### #103 Condenser shut-off of the bypass on low vacuum

- Cold shutdown: start the cooling water pumps and the vacuum pumps. The status goes from "CONDENSER NOT COOLED" to "NO VACUUM", and after about 55 minutes of plant time, below 150 mbar, to "COOLANT COLD".
- Heat up without the vacuum pumps: the warning "Pressure high" in the row "Secondary loop" comes on at 290.4 °C, the lamp of the condenser on the overview lights, and the steam relief valves hold the pressure.
- Page "Secondary loop": the pressure scale is yellow from 135 and red from 169 mbar.
- Primary loop page, "?" on "Pressure", at 1280 × 720: the card has the steps for the cooling water and the vacuum pumps, and covers no button.

Good to know:

- #101 had made the heat-up card so wide that it covered the RHR buttons at 1280 px; shorter text corrected that here. It was then still about 41 px too tall for a window of 720 px; #112 changed that.
- The status keeps "CONDENSER NOT COOLED" for lost cooling water; air has its own text, "NO VACUUM".
- The tile reads "Pressure high", as the full name does not fit; the event log has "Condenser pressure high".
- New golden run `pull-vacuum` and edge run `heat-up-no-vacuum`. No existing recorded run or expected value changed.
- CRAP above 6: `approachByDilution` 10, `control` and `Scale` 7. `unblocked` got no score, as the tool could not match its coverage.

### #105 Hotwell and condensate storage tank, with makeup and reject

- Page "Secondary loop", 10 % power: hotwell 50 %, tank 1700 m³. Put makeup on OPEN: the hotwell rises and the tank falls; back on AUTO it passes nothing. The same the other way with reject.
- Overview: the hotwell with its level is below the condenser, and the feedwater line starts there.
- 10 % power, stop all cooling water pumps and open the steam relief valve fully by hand: the tank is empty after about 1 h 55 min of plant time, the hotwell some 7 minutes later, and the feedwater then stops.

Good to know:

- Every golden and edge run now checks at every second that the water of the steam generators, hotwell, tank and what was lost to the atmosphere adds up.
- The water has one density, 1000 kg/m³ (A).
- New edge run `condensate-runs-out`. No recorded run and no existing expected value changed.
- CRAP above 6: `approachByDilution` and `runScenario` 10, `check` 9, `play`, `Scale` and `equipmentCommand` 7. `Overview`, `lamp`, `link` and `available` got no score, as the tool could not match their coverage.

### #109 Cool down on the steam relief valves without a condenser

- Hot standby, stop the four cooling water pumps: the bypass shuts and its status text gives the cause. Put the steam relief valve on manual at about 3 % and open it further every ten minutes, to hold about 14 kg/s of steam: the coolant cools at about 28 K/h and the storage tank falls. Below 177 °C and 30 bar residual heat removal can take over; then shut the relief valve.
- Or look at the report: `pnpm sim relief-cool-down`, then `pnpm sim:view relief-cool-down`.

Good to know:

- Measured: residual heat removal takes over after 4 h 11 min. Over any half hour, after the first, the rate is 27.6 to 29.9 K/h; the first half hour is slower, about 22 K/h. 227 t of steam is lost: 177 t from the tank, 36 t from the hotwell and 14 t from the steam generators.
- ADR 0012 marks M2.2 as done: both parts of its "done when" hold.
- New recorded run `relief-cool-down`. No existing recorded run or expected value changed.
- CRAP above 6: `approachByDilution` 10, not changed here.

### #112 Reference card "Heat-up" on the page "Condenser" too

- In Chrome at 1280 × 720 and 1920 × 1080, open the card with "?" on "Pressure" (primary loop page) and with "?" on "Vacuum pumps" (page "Secondary loop"): it is whole in the window and covers no reading, lamp or button.
- The note on RHR is now small text in the title line of the card. Is it easy to read?
- Open the card on the primary loop page and go to "Secondary loop" with the arrow keys: "Steam generation" does not show it, "Secondary loop" does. After its close button it stays away on both pages.
- Open the warnings panel with "All" while the card is open: nobody has looked at the two together yet.

Good to know:

- Measured in headless Chromium at 1280 × 720, with the header held on one row: the card ends at 705 px on the primary loop page and at 612 px on "Secondary loop". If the header wraps, it ends at 753 px on the primary loop page, so the last part needs scrolling.
- A card with more than one page is kept when its page is left; a card with one page still closes.
- Seen, not changed: in cold shutdown the decay heat can read "3.8e-11 %".
- No recorded run and no golden or edge expectation changed.
- CRAP above 6: `Board` 8.

### #114 Reference card "Bypass limit" off the steam relief valve

- In Chrome at 1920 × 1080 and 1280 × 720, page "Steam generation", "?" on "Room on the bypass": the card opens below the plate "Steam relief valve", over the turbine placeholders, and is whole in the window. With the relief valve in automatic and in manual, its buttons and knob are free and work.
- The rows are tighter and the text is a little smaller. Is it easy to read?

Good to know:

- The card follows the height of the relief valve plate, so it moves about 60 px down when you choose Manual, and back up in Automatic.
- Measured in headless Chromium at 1280 × 720 in manual: 73 px are left below the card, or 21 px if the header wraps to two rows.
- The content of the card is unchanged, and so are all recorded runs. No method above CRAP 6 in the changed files.

### #115 Two overviews: primary and secondary

- At 1920 × 1080 and 1280 × 720, the header on every page: "Primary" and "Secondary" stand one above the other, the one shown is lit, and SCRAM stays on the first row.
- The primary overview: the four loops with their steam generators in the corners, and each reactor coolant pump in its own loop. Stop one pump: only that one goes grey.
- The secondary overview: the steam to the condenser, the water back, and greyed out what epic 3 brings.
- Click a steam generator on either overview: the page "Primary loop" opens. Esc goes to the primary overview, and the arrow keys pass both.
- The keys 1 to 7 open the pages in the order of the arrow keys, also without Shift on an AZERTY keyboard. Each page shows its number in the top right corner without hiding anything, at 1920 and 1280 px.
- Page "Steam generation" with steam safety valves open: the lamp says how many, for example "2 of 5 steam safety valves open".

Good to know:

- Compared with the layout in the ticket, the cooling water pumps and the vacuum pumps stand in a box each and 10 units lower, and the names of the reactor coolant pumps take two lines.
- Accepted by the owner, after the rename to "Primary" and "Secondary": the two overview buttons stay one above the other, because side by side they push SCRAM off the first row at 1280 px.
- The status LCD may now become narrower at 1280 px, so that wide fonts do not push SCRAM off the first row. In Chrome on the Mac it is 323 px wide there.
- Makeup and reject are green when the switch is on OPEN, or when water flows in AUTO.
- The alarm of the storage tank lights the lamp of the hotwell, as before: ADR 0015 gives the tank no lamp.
- No recorded run changed. CRAP above 6: `Board` 9, which chooses the page.

### #116 Steam generator level, with swell and shrink

- The level in the four steam generators of the primary overview, in the one of the secondary overview, and with its scale on the plate "Feedwater" of the page "Steam generation".
- Raise the load in a step: the level swells first. Scram from power: it dips and then recovers.
- Let the level go below 25 % or above 60 %: the yellow warning comes on, the playback goes back to 1×, and the lamps of the steam generators light on both overviews.

Good to know:

- The automatic feedwater now follows the steam flow with its lag of 10 s, no longer the heat arriving. Otherwise the level would settle beside its program.
- Recorded anew with the owner's approval: `cool-down`, `raise-power`, `scram-restart` and `start-up`. In `steamValves.test.ts` the lower limit is 1.012 bar for the case without heat only.
- The warning for a low level comes on in two scenarios: `hold-power-100` after 443 s and `condensate-runs-out` after 7449 s.
- Accepted by the owner until the turbine comes: the hidden preset at 100 % power does not stay on its level. The bypass takes about 44 % power at most; the rest of the steam, about 1000 kg/s, leaves through the relief and safety valves to the atmosphere, and makeup returns at most 300 kg/s. The hotwell runs empty after about 7 minutes and the session ends after 545 s. The water balance closes. Up to the limit of the bypass no water is lost.
- The scenario report has a graph of the level and the programmed level.
- The test "warms with the loop, its pressure rising and no steam leaving" went over its limit of 30 s once under coverage (31.3 s) and passed in the other runs.
- CRAP above 6: `Scale` 7 and `equipmentCommand` 7.

### #117 Condensate pumps, and the page "Condenser" in three columns

- The page "Secondary loop" at 1920 × 1080 and 1280 × 720: a column each for the condenser, the hotwell and the deaerator, which is still a placeholder.
- Open the reference card "Heat-up" there: it lies over the third column, and the pumps and valves of the other two stay free. Step 5 is new: start a condensate pump.
- The secondary overview: three pumps on the feedwater line, green when running. A click opens the page "Secondary loop".
- Heat up from cold shutdown without a condensate pump: the level of the steam generators falls once steam is drawn. With one running it holds.

Good to know:

- No recorded run changed. Of the scenarios from cold shutdown, only those that make steam start a pump: the heat-up, the start-up and the heat-up without vacuum.
- The card moved from below the vacuum pumps, as three columns leave no room there.
- At 100 % power two pumps pass 1908 kg/s and the preset draws about 1836 kg/s, so little is left for reject.
- One test in `pressurizer.test.ts` that heats up from cold shutdown now starts a condensate pump.
- The test "warms with the loop, its pressure rising and no steam leaving" again went over its limit of 30 s once (31.1 s) with all tests at once, and takes 13 s alone.
- CRAP above 6: `approachByDilution` 10, not changed here, and `equipmentCommand` 8.

### #118 Deaerator with its valve, level and warnings

- The third column of the page "Secondary loop": the deaerator level with its scale, and the valve with its flow and its switch AUTO, OPEN, SHUT.
- The secondary overview: the deaerator with its level and lamp, and its valve on the line from the condensate pumps.
- At 10 % power, stop the condensate pump: the warning for a low level comes on after about 10 minutes, and the feedwater stops after about 26 minutes.
- Put the valve on SHUT or OPEN: the warning for a low or a high level comes on, the playback goes back to 1×, and the lamp of the deaerator lights.

Good to know:

- Accepted by the owner: in AUTO the deaerator valve passes what the feedwater draws, with a correction that brings the level back to 50 % (ADR 0015), and does not work between two fixed levels as makeup and reject do.
- No recorded run changed. The water starts as warm as the condensate, as nothing heats it before #119.
- The edge scenario `condensate-runs-out` now runs for 8790 s instead of 7920 s, as the deaerator feeds the steam generators for 15 minutes more. Its test checks that there is no feedwater from the moment the deaerator is empty, no longer from when the hotwell is. The coordinator allowed this, as the ticket and ADR 0015 ask for it.
- Four tests of #117 on the condensate pumps follow the new path: without a pump the feedwater stops once the deaerator is empty.
- The warning for a low deaerator level comes on in `hold-power-100` after 536 s, in `condensate-runs-out` after 7708 s and in the new edge scenario `condensate-pumps-stopped` after 692 s. That for a low steam generator level in `condensate-runs-out` now comes after 8365 s.
- The test "cools a warm loop" in `primary.test.ts` went over its limit of 30 s once with all tests at once, and takes 15.5 s with four side by side.
- CRAP above 6: `approachByDilution` 10, `runScenario` 10, `check` 9, `play` 9 and `Scale` 7.

### #119 Deaerator heating and the high pressure heater

- The third column of the page "Secondary loop": the temperature and pressure of the deaerator, and its heating switch. From cold shutdown with the heating on it reaches 105 °C after about 16 minutes.
- The secondary overview: the temperature in the deaerator, and the high pressure heater on the line to the steam generators. A click on it opens the page "Secondary loop".
- The reference card "Heat-up" has a new step 6: switch the deaerator heating on.

Good to know:

- Accepted by the owner:
  - On the page "Secondary loop" the card "Heat-up" lies over the heating switch of its own step 6. Close the card to use it.
  - The temperature of the deaerator follows the load of the steam generator level: the steam flow with its lag of 10 s.
  - Above about 17 % load the heating gives what the condensate coming in takes, and at most 100 MW on top for the tank (A).
  - The hidden preset at 100 % power does not start at rest: the deaerator falls from 165 to about 152 °C in the first half minute and comes back to about 163 °C.
- Recorded anew with the owner's approval: `heat-up`, `start-up`, `raise-power`, `scram-restart`, `cool-down` and `relief-cool-down`. With warmer feedwater each kg of steam takes less heat: the first steam of a heat-up comes 6 minutes earlier, and the plant cools down a little slower.
- Changed in the tests with the owner's approval: hot standby gives 6.0 kg/s of steam (was 5.4). After a scram with the bypass shut the steam relief valve opens once (was twice). In `bypass-limit` the valve may be up to 0.005 % short of fully open (was exactly open): it is full as the alarm comes on, and at 99.999 % by the end of that second.
- A lot of cold condensate can pull the deaerator below its temperature at low load. The heating never cools.
- The feedwater heating reads a little above zero while the high pressure heater has nothing to do, as water at 76 bar holds slightly more heat than the constant for the deaerator says. The energy balance closes.
- CRAP above 6: `approachByDilution` 10, not changed here.

### #120 Page "Feedwater" with the feed pumps and the start-up feed pump

- The pages "Steam generation" and "Secondary loop": the feed pumps on "Secondary loop", the start-up feed pump and the steam generators on "Steam generation". The feedwater valve is still a placeholder.
- The mark under the scale of the steam generator level: it shows the programmed level.
- The knob of the start-up feed pump: turned fully it changes the flow by 5 kg/s each second (A). Does it feel right?
- The secondary overview: the two feed pumps, and the start-up feed pump on its own line from the storage tank. A click on a feed pump opens the page "Secondary loop", on the start-up feed pump "Steam generation".
- At 10 % power, stop the feed pump: the level falls, the warning for a low level comes on, and the session ends with the steam generators dry.

Good to know:

- Decided by the owner: "Feedwater temperature" stays that of the water from the feed pumps, after the high pressure heater, also while the start-up feed pump adds water of 12 °C.
- No recorded run changed. Until #121 the feedwater is automatic: the feed pumps fill in what the start-up feed pump does not give.
- "Feedwater flow" is the sum of both paths, "Feed pump flow" that of the feed pumps alone. "Flow set" is what the knob asks, also while the pump is off.
- The mark for the programmed level is on the page "Steam generation" only.
- The high pressure heater on the secondary overview opens the page "Secondary loop", where the feedwater heating is.
- CRAP above 6: `approachByDilution` 10, `runScenario` 10, `Board` 10, `check` 9, `play` 9 and `Scale` 8.

### #121 Feedwater valve by hand

- The page "Steam generation": the feedwater valve with its opening and its knob. Turned fully the knob moves it by 2 % each second (A); one step is 0.1 %, about 2.3 kg/s. Does it feel right?
- 10 % power: the valve stands at 6.9 % and the level stays within 2 % for an hour untouched. Open the valve a little: the feedwater flow goes above the steam flow and the level slowly rises.
- 1 % power: the start-up feed pump feeds. Raise power and hand over to a feed pump and the valve at about 2 %.
- Heat up from cold: nothing feeds the steam generators by itself. Without the start-up feed pump the level falls to the warning.
- The secondary overview: the valve on the feedwater line, with its opening above it, and the feedwater flow in line with the steam flow.
- The card "Heat-up" with the feedwater steps, on "Primary loop" and "Secondary loop".

Good to know:

- The automatic feedwater is gone. In the scenarios a scripted operator holds the level: one look per 10 seconds, only with commands the board has. It hands over to the feed pumps above 28 kg/s and back below 20 kg/s.
- Hot standby makes 5.2 kg/s of steam instead of 6.0, as the 12 °C water of the start-up feed pump takes more heat than that of the deaerator.
- Recorded anew with the approval of the owner: `heat-up`, `start-up`, `raise-power`, `scram-restart`, `cool-down`, `relief-cool-down` and `steam-by-hand`. In `cool-down` the operator lowers the setpoint in steps of 4 K instead of 8 K below 180 °C, as a second warning "Bypass near its limit" came on otherwise.
- Test expectations changed with the approval of the owner: the final steam flow of `heat-up` (5.1 kg/s), the peak temperature difference of `pumps-tripped` (33.86 K, 1.7 K short of the scram), and the order of two alarms after a scram with the bypass shut.
- In Chrome at 1280 × 720 the card "Heat-up" ends about 26 px below the window on "Primary loop", so its last step needs a scroll. It was as high before this ticket.
- CRAP above 6: `approachByDilution` 10, `feedCommand` 9 and `createPrimaryLoop` 9.

### #122 Golden scenarios for the feedwater by hand

- `pnpm sim level-by-hand`: an hour at 10 % power. Twice the valve is set 1.5 points wrong and left for five minutes. The level falls to about 30 %, later rises to about 45 %, and the operator brings it back each time without a warning.
- `pnpm sim feed-hand-over`: from 1 % power on the start-up feed pump to about 10 % on a feed pump and the valve, in half an hour. The handover comes after about three minutes, and the feedwater flow stays with the steam flow.

Good to know:

- An untouched 10 % preset already holds its level for an hour, so the first run needs the wrong settings to show the operator at work.
- The handover run ends at 9.8 % power, as the scripted rod operator stops within 0.5 % of its target.
- The report of every scenario now shows the feedwater flow beside the steam flow.
- Two new recorded runs; no existing one changed. ADR 0015 is marked as built.
- CRAP above 6: `approachByDilution` 10, not touched by this ticket.

### #127 Scram on low steam generator level

- The scram "steam generator level low" below 11.5 % and the refused reset, on the board.
- The red band on the scale of the steam generator level, on the page "Steam generation" once #133 has landed.

Good to know:

- The level shrinks further after the scram and may read 0 % for a quarter of an hour (ADR 0015).
- No recorded run changed. `feed-pumps-stopped` now runs 8100 s and `condensate-runs-out` 9300 s. The first got a time limit of 120 s instead of 30 s.
- Two unit tests now feed the steam generators, or their level would reach the scram.
- The page "Reactor" scrolls to 818 px at 1280 × 720. The worker says the ticket did not change its layout.
- The test "warms with the loop" in `steamGenerator.test.ts` once timed out at 30 s under coverage.
- The overview test that failed on `dev` since `6da3cfe` is fixed in its own commit, `203c7d9`.
- CRAP above 6: `Scale` 8.

### #133 Pages "Steam generation" and "Secondary loop"

- Both pages at 1920 and 1280 px on the Mac.
- "Steam generation": the bypass column is 1.2 times as wide as the others, unlike the prototype. With four equal columns the page scrolled to 770 px in headless Chromium.

Good to know:

- "Secondary loop" ends at 697.6 px of 720, and at 700 px with the header of cold shutdown.
- A bookmark on `#secondary` now opens the new "Secondary loop"; `#feedwater` and `#condenser` open the primary overview.
- With "Heat-up" open at 720 px the card lies over the title of "Feed pumps"; its buttons are free.
- A few entries in this file were reworded, as a plain rename made no sense for the page that is gone. Older entries still describe the old layout.
- `docs/plant/bypass-limit.md` still says its card opens to the right of "Room on the bypass"; only the page name was changed.
- `main.yml` runs `test:unit` and not the `ui` tests, which is how a failing overview test stayed on `dev`.
- CRAP above 6: `Board` 9, `onKey` 7.

### #128 Level control through the feedwater valve

- "Steam generation": the plate "Feedwater valve" with Automatic, Manual and the line in place of the knob.
- 10 % preset: stop and start the feed pump, and watch the valve.
- 100 % preset (hidden): the valve follows the steam flow, which starts at 760 kg/s until the relief valve opens.

Good to know:

- A load step from 10 to 30 % needs the rods to hold the coolant temperature, or the bypass shuts off cold. The level stays between 35.8 and 46.6 %.
- A preset starts with the integral at zero; a switch to automatic starts from the present flow.
- The start-up feed pump is still by hand (#129). At 1 % and hot standby the valve is shut.
- The controller gains from the source hold in the engine. No recorded run changed.
- CRAP above 6: `approachByDilution` 10, `feedCommand` 10, `createPrimaryLoop` 9.

### #129 Start-up feed pump on level control

- Page "Steam generation": the plate "Start-up feed pump" with Automatic and Manual.
- 1 % power: start a feed pump; the flow changes over by itself.
- The card "Heat-up", now seven steps, on "Primary loop" and "Secondary loop".

Good to know:

- In automatic with the pump off, "Flow set" reads 0.0 kg/s, so a switch to manual then starts at 0.
- While the valve travels (5 s), the pump in automatic fills the gap.
- At 1280 x 720 the open card "Heat-up" still reaches 27 px below the window on "Primary loop".
- No recorded run changed. CRAP above 6: `feedCommand` 11, `createPrimaryLoop` 9, `step` in `primary.ts` 7.

### #135 Version number in the header

- Every page: the version and commit under the page title, top left, at both screen sizes.
- The first pull request to `main`: the check "Version" runs and passes. It has only been run by hand so far.

Good to know:

- The version is now 0.2.3 and goes to 0.2.4 with the first `pnpm roadmap` after M2.4 is closed.
- `pnpm dev` reads the commit when it starts, so after a commit it shows the old one until a restart.
- The `+` for uncommitted changes looks at tracked files only.
- To let the check block a merge, it has to be made required in the settings of `main` on GitHub.
- CRAP: none above 6.

### #130 Trips of the feed pumps

- The lamp "Pumps tripped" / "No pump trip" on the plate "Feed pumps", and the lamp at the feed pumps on the secondary overview.
- Set off each trip once by hand: a high level with the feedwater valve left open, a low deaerator level with the condensate pumps stopped. Then try to start a feed pump.

Good to know:

- With the owner's approval, `condensate-runs-out` expects the trip on deaerator level: the feedwater stops at 8076 s instead of 8259 s, and the scram and the dry steam generators come about 3 minutes earlier. No golden recorded run changed.
- The deaerator can no longer be emptied through the feed pumps. The unit tests that did so were rewritten, and the rule at 100 % level is now tested on its own.
- A unit test in `steamGenerator.test.ts` sets the valve to 188 kg/s instead of 213, as more now ends in the trip on high level.
- The hidden preset at 100 % power now trips the feed pumps, as its deaerator drains. Its golden test is parked.
- CRAP above 6: `feedCommand` 11, `step` in `feedTrips.ts` 9, `createPrimaryLoop` 9, `step` in `primary.ts` 7.

### #131 Start-up feed pump on STANDBY

- Page "Steam generation": the plate "Start-up feed pump" with OFF, STANDBY and ON, waiting and after a start by the low level. The word "Pump" left the plate, as the buttons wrapped at 1280 px.
- The secondary overview: the pump on standby shows as the vacuum pumps do.

Good to know:

- The event log now says "Start-up feed pump switched to OFF", "STANDBY" or "ON".
- The edge scenario `condensate-runs-out` now starts the pump at 8076 s and passes unchanged. `condensate-pumps-stopped` and `feed-pumps-stopped` changed as the ticket asks. No golden recorded run changed.
- The hidden preset at 100 % power now starts the pump at 686 s and ends dry at 1298 s. No test covers it.
- Three unit tests on the condensate pumps now switch the pump OFF first.
- CRAP above 6: `feedCommand` 11, `createPrimaryLoop` 9, `watch` 8, `protectFeedwater` 7, `step` in `primary.ts` 7.

### #132 Golden scenarios for level control and the lost feed pump

- `pnpm sim feed-pump-lost`: the only feed pump lost at about 30 %, the scram, the start-up feed pump taking over, and the level back on its program.
- `pnpm sim raise-on-level-control`: 1 to about 30 % with one feed pump started by the operator.

Good to know:

- With the owner's approval, `cool-down`, `heat-up`, `lower-setpoint`, `raise-power`, `relief-cool-down`, `scram-restart`, `start-up` and `steam-by-hand` are recorded anew, and `pumps-tripped` and `steam-valves` expect new values. No tolerance changed.
- The scripted operator starts a feed pump above 28 kg/s of steam, a little under the 30 kg/s of the ticket.
- In `lower-setpoint` the steam flow peaks at about 223 kg/s for a short while; no feed pump is started and the level stays within 0.5 %.
- `low-flow-delta-t` now starts a feed pump too.
- CRAP: none above 6.

### #134 Report server refuses another host name

- `pnpm sim:serve`: http://localhost:4174/ works, and `curl -H "Host: example.com" http://127.0.0.1:4174/` gives 403.
- Code scanning alert 2 closes only after the fix is merged into `main`.

Good to know:

- `[::1]` and `localhost.` with a dot are refused too. The case of the name does not matter.
- Node answers a missing `Host` with 400 by itself; that is switched off so that it gets 403.
- CRAP: none above 6.

### #138 UI finetuning of the board

- The new pump symbol on both overviews at 1280 px, above all the grey pumps that are off. The edge and triangle of a pump went from #555 to #333.
- Page "Steam generation": the three knobs in automatic and manual. The note for automatic under the valve modes is smaller, so that it does not wrap or move the knobs.
- The secondary overview: the start-up feed pump below the feed pumps, "Feedwater flow" between the two lines, and a click on the steam generators.
- Switch the start-up feed pump to OFF: neither Automatic nor Manual is lit, and both and the knob are refused.

Good to know:

- A knob that the engine refuses now also sends at its end stop, so that the refusal shows at 0 %.
- The scripted operators switch the start-up feed pump on before they set its mode and flow. No recorded run or expected value changed.
- ADR 0014 still says that the steam relief valve has its knob in manual; it was outside the ticket.
- CRAP above 6: `feedCommand` 12, `keyDown` 9, `createPrimaryLoop` 9, `watch` 8, `protectFeedwater` 7, `step` 7.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30. The layout of the reactor panel is done: the owner finished it on 25 December 2026, for 1920px and 1280px wide.

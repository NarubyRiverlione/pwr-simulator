# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35), those of #76, #78 and #79 in ADR 0007 and ADR 0013, those of #86, #90, #91 and #93 in #97, #100, #99 and #98, those of #102 in ADR 0014, that of #104 in #111, and that of #105 on the hotwell water in ADR 0014. New ones are listed here.

- **Q103.1** The heat-up card has two steps more since M2.2 and is about 41 px too tall for a window of 1280 × 720: the last step and the note need scrolling. How should it fit again? a) A small ticket for the layout: another place or tighter rows, with both steps kept. b) Merge the steps for the cooling water and the vacuum pumps, which gains 20 px, so it still needs tighter rows. c) Leave it. Recommended: a.
- **Q105.2** The water in the storage tank is at 12 °C (A), as the sea. Is that right? Recommended: yes.
- **Q105.3** With reject on SHUT a full hotwell still takes the condensate and reads above 100 %. Is that right? Recommended: yes, as the water has nowhere else to go and the warning at 70 % comes long before.
- **Q105.4** The overview shows the hotwell, but not the tank, makeup and reject; the mockup draws makeup and reject. Are they wanted there? Recommended: no, the page "Condenser" has them.

## To check per ticket

### #71 Code review defects

- Pause with all rods in, Latch on, SA, press Out, SCRAM, hold reset, resume: the rods stay in and the lever is released.
- On the reactor or primary loop page, open the preset menu and press Esc: the menu closes and the page stays. A second Esc goes to the overview.
- Start `pnpm sim:serve` twice: the second prints one line that names the port and `PORT`.

Good to know:

- A refusal still stays in the status as before; only the comment in the engine changed.
- No golden or edge run changed.
- CRAP above 6: `driveLever` 10; `driveGroup`, `advance`, `move` and `perform` 7. `speedOf` got no score, as the tool could not match its coverage.

### #73 Latched lever let go before a scram

- Hot standby, Latch on, SC, press Out and let go, SCRAM, hold reset: the lever is released, and a new press moves the rods as usual.

Good to know:

- The two effects named in the ticket, a coolant cold alarm with nobody on the lever and a period short block that stays, could not be reproduced through the engine before the fix: the coolant settles at about 292 °C after a scram, and a dilution scrams on source range high first. The tests are therefore on the rod drive.
- No golden or edge run changed.
- CRAP above 6: `driveLever` 10; `driveGroup`, `advance`, `hold` and `move` 7. `hold` is new in this list, for the one branch the fix added. `speedOf` got no score, as the tool could not match its coverage.

### #74 No full power until the turbine

- The preset menu, and "Choose another" at the end of a session, do not offer 100 % power.
- The overview shows no electrical output, and nothing looks missing where it was.
- Raise power from the critical preset to about 30 %: the coolant average settles at about 298.5 °C and the steam pressure at 76.3 bar.

Good to know:

- `pump-lost` was not named in the ticket, but uses the same operator: it now loses the pump at about 30 % instead of full power. Its other checks are unchanged.
- The checks at 30 % follow from the model, with the width of the full power bands; the derivation is in `sim/golden/bands.ts` and the closing comment. #75 worked them out anew for its steam pressure.
- A scram from 30 % still gives the alarm "Pressurizer pressure low".
- Only `raise-power`, `scram-restart` and `start-up` were recorded anew.
- Seen, not changed: "Out of service" at the residual heat removal on the overview is slightly wider than its LCD.
- CRAP above 6: `approachByDilution` 10, not changed by this ticket. The methods of `Overview` got no score.

### #75 Free steam pressure, held by the bypass valve

- The new page "Secondary loop" at 1920 and 1280 px: steam pressure and flow, with feedwater flow and a placeholder for the feedwater pumps below, in the first column; the bypass valve with its opening, and the room on the bypass below it, in the second, with red on the heat scale from the bypass limit; the third has placeholders for the turbine speed and the turbine valve.
- The overview: steam pressure and steam flow above the steam generator, and the bypass valve with its opening. The steam generator and the valve open the new page.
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

- On the Secondary loop page, switch between Automatic and Manual: the valve does not jump, also when the pressure is far from the setpoint.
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

### #80 Knip in lint:ci

- Nothing to see in the app. `pnpm knip` reports nothing, and `pnpm lint:ci` now runs it.
- The next deploy to Pages passes its lint step, which now includes knip.

Good to know:

- After pulling, run `pnpm install` once, or `pnpm lint:ci` does not find knip.
- Besides the re-exports of the ticket, `BypassReadout` went, and the function `atWaterEnthalpy`: a leftover of the steam generator that #75 replaced.
- Knip does not report code that only tests use.
- No method above CRAP 6, and no recorded run changed.

### #78 Steam relief and safety valves

- 10 % power, Manual, shut the bypass: within a minute at 60× the steam relief valve opens, with a yellow alarm, and holds the pressure at about 79 bar.
- Raise power to about 30 % and shut the bypass by hand: the steam relief valve opens, then a steam safety valve, with a red alarm. The reactor settles at about 26.5 % by itself. With a scram at the same moment only the relief valve opens.
- The overview shows both valves on the steam line, and each opens the Secondary loop page.
- The annunciator has twelve tiles, and the pressurizer alarm now says "Pressurizer relief or safety valve open".

Good to know:

- The steam pressure peaks at about 79.2 bar after the scram, and at about 82.7 bar without one.
- "Steam flow" is all the steam that leaves the steam generators, through every valve.
- Past about 40 % power the bypass cannot take the heat, so the steam relief valve alarm comes on.
- In the mockup of the plant overview the auxiliary steam line and the bypass branch moved a little to make room.
- The worker saw SCRAM on the second row at 1280 px, also without this ticket. In Chrome on the Mac it stays on the first row.
- No existing recorded run changed.
- CRAP above 6: unchanged `approachByDilution` 10, and `Scale` 7.

### #81 Feedwater temperature follows the load

- On the Secondary loop page, "Feedwater temperature" reads 30 °C at cold shutdown, 40 °C in hot standby and 123 °C at 10 % power.
- The bypass limit is now 44.3 % of full power at 76.3 bar; it was 39.8 %.

Good to know:

- Recorded anew with the owner's approval: `heat-up`, `start-up`, `lower-setpoint`, `raise-power`, `scram-restart` and `steam-by-hand`. No tolerance changed.
- A heat-up reaches hot standby about 16 minutes later, as the water that fills the steam generators is colder.
- 3 % more steam by hand now raises the power by 3.55 points; it was 3.06.
- After a scram with the bypass shut, the cold refill shuts the steam relief valve at 41 s and it opens again at 179 s, so its alarm comes twice with no hand on the bypass. That is meant (ADR 0007).
- The bypass opening is no longer the heat divided by the bypass limit: the limit uses the warmer feedwater of a fully open valve.
- CRAP above 6: only the unchanged `approachByDilution` 10.

### #92 Clearing points of the alarms

- Raise power to about 30 %, shut the bypass by hand and scram at the same moment: "Pressurizer pressure low" comes once, no longer twice within 7 s. "Steam relief valve open" still comes twice.
- An alarm can stay lit with the needle just back in the green, for example the pressurizer pressure between 150 and 151 bar.

Good to know:

- No scram setpoint, withdrawal block or gauge band moved, and no recorded run changed.
- No method above CRAP 6.

### #77 Low temperature shut-off of the bypass valve

- 10 % power, Manual, open the bypass to 60 %: after about 34 s the valve shuts by itself and stays at 0 %, also once the coolant is warm again. The first alarm on the way puts the playback speed back to 1×.
- Cold shutdown: the status LCD says "BYPASS SHUT OFF: COOLANT COLD", without an alarm, and the lamp beside the override says the same.
- Switch "Low temperature override" on at cold shutdown: the lamp says "Limited to 25 %", and the knob stops there in manual.
- Hot standby, override on, lower the setpoint step by step: the plant cools down until residual heat removal can take over, after about 2 hours and 20 minutes in the scenario.

Good to know:

- Known limitation, kept by the owner and noted in ADR 0013: with the override on, in automatic, at 10 % power and a setpoint of 60 bar, the valve swings between a quarter and fully open. It does not happen shut down or at 70 bar.
- With the bypass shut off and heat arriving, "Room left" goes below zero and the steam pressure rises to the steam relief valves.
- `scram-restart` is recorded anew with the owner's approval: after the scram the bypass is shut off from 51 to 218 s. `cool-down` is a new recorded run. No other changed.
- The cooldown gives one alarm, "Pressurizer pressure low", as the pressure follows its setpoint down.
- CRAP above 6: `control` in `src/engine/bypass.ts` 7, and the unchanged `approachByDilution` 10.

### #94 "-0.0 %" and "Out of service"

- Cold shutdown, Secondary loop page: "Heat to steam generators" reads "0.0 %", without a minus sign.
- 10 % power, overview: "Out of service" fits inside its LCD, with room to spare. At cold shutdown it says "In service".

Good to know:

- One function, `formatFixed`, now writes every value that can be just below zero: the heat and the room on the bypass, the margin to boiling, the energy totals and the reactor period. A value that is really negative keeps its sign.
- The LCDs of the steam relief and safety valves on the overview are a little wider too.
- No recorded run changed, and no method above CRAP 6.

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

- Reactor page: "Room on the bypass" is gone. "Boron" stands beside "Coolant" at 1920 px and on the left at 1280 px. The heat scale, yellow from 80 % of the bypass limit and red from the limit, is on the secondary loop page.
- Raise power slowly past 44 %: "Bypass near its limit" comes on at about 36 %, "Bypass at its limit" at about 45 % and "Steam relief valve open" at about 47 %.
- Overview: a lamp at the bypass valve lights yellow with either alarm.
- The annunciator has fourteen tiles: one row at 1920 px, two rows when unfolded at 1280 px. #91 will rearrange it.

Good to know:

- In the scenario the reactor settles at 49.9 % and 79.1 bar, with the safety valves shut and no scram.
- During the known swing around the shut-off temperature (ADR 0013) both alarms come on about 40 times in 20 minutes.
- The bypass limit reads the feedwater enthalpy from a table, within 0.01 kJ/kg: without it every engine step took 25 % longer. Nothing in the plant follows from it.
- No recorded run changed. The list of alarms of `cool-down` did (Q79.2).
- CRAP above 6: the unchanged `approachByDilution` 10, and `Scale` 7.

### #95 Long engine runs in the tests

- Nothing to see in the app: only `src/engine/primary.test.ts` changed.

Good to know:

- On `DevBox` with coverage, the hot range test went from 32.5 s to 2.0 s and the withdrawal block test from 22.7 s to 0.3 s. Both start warm, as the ticket asks, and both were seen to fail when the engine was made wrong on purpose.
- `pnpm test` as a whole takes as long as before there, about 5.5 minutes: the golden scenarios set its length.

### #84 board.css split by panel

- Nothing should look different: a look at the four pages, a reference card, the preset menu, the event log and a session end, at 1920 and 1280 px.

Good to know:

- `src/board/board.css` now holds only the list of imports; the styles are in `src/board/styles/`. A new panel needs one new file and one line in `board.css`.
- The worker compared 94 states at each width, and the coordinator repeated it for the four pages with two presets, the preset menu, a card and the event log: no style differs. The built stylesheet has the same 176 rules.
- Knip does not read CSS, so an `@import` of a missing file is not found by `pnpm lint:ci`.

### #86 Reference card: why the bypass limit varies

- Secondary loop page, "?" on "Room on the bypass": the card opens over the turbine placeholders and leaves the bypass controls, the knob and the readings free, at 1920 and 1280 px.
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
- The place of each warning. Reactor: short period, coolant cold, power high, neutrons rising. Primary loop: pressure low, pressure high, flow low. Secondary loop: bypass near limit, bypass at limit, steam relief open.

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
- A cooldown that takes RHR into service with four pumps running raises it too, and it stays lit. The ticket already says that the condition then needs another look.
- The event log and the tooltip say "RHR on, no heat-up", the tile "RHR on".
- A test compares the figures on the card with the engine. The page is `docs/plant/heat-up.md`.
- No recorded run changed by this ticket. The expected warnings of `heat-up`, `start-up` and `cool-down` did.
- CRAP above 6: `Board` 7, fully covered by tests.

### #88 Primary loop page without the energy totals

- Primary loop page at 1920 and 1280 px: "Energy since the preset" is gone, and "Coolant" is as wide as two of the three subpanels below it, so the edges line up.

Good to know:

- The page at 1280 px is now 734 px high instead of 764.
- The energy totals stay in the engine, where the scenarios check the energy balance with them.
- The decay heat in cold shutdown reads as a very small number, such as 1.5e-10 %. It did so before.

### #89 Delta T reading and overpower delta T scram

- Primary loop page: "Delta T" after "Cold leg", with a scale from 0 to 50 K, yellow from 33.7 K and red from 35.6 K.
- Preset 1 %, stop all pumps and withdraw rods in short pulls: the warning "Delta T high" and then the scram "overpower delta T", at about 5 % power.
- The warning lights "Delta T high" in the primary loop row of the warnings panel, and the lamp at the reactor on the overview.

Good to know:

- Delta T at full power and full flow is 32.7 K in the engine, not the 35 K the ticket expected. So the warning is at 33.7 K and the scram at 35.6 K, where it expected 36 and 38 K. The percentages are those of the ticket.
- The warning clears at 102 % (33.4 K), like "Power high". The ticket did not name a clearing point.
- After all pumps trip at full power, delta T peaks at 33.7 K after 4 s and never refuses the scram reset. Only the rods do, until they are in.
- The closest existing scenario is `hold-power-100`, 1.0 K below the warning. No recorded run changed.
- CRAP above 6: the unchanged `approachByDilution` 10 and `Scale` 7.

### #97 Reference card "Bypass limit" without the rule of thumb

- Secondary loop page, "?" on "Room on the bypass": the line with the rule of thumb is gone, the rest of the card is as it was.

Good to know:

- `docs/plant/bypass-limit.md` still says why the limit is not one fixed figure per bar.

### #96 No "Bypass at its limit" while the override limits the valve to a quarter

- Hot standby, reactor shut down, low temperature override on, and lower the pressure setpoint in steps: no "Bypass at its limit" while the coolant is below 289.4 °C. "Bypass near its limit" can still come.
- Above that temperature it works as before, also with the override on: fully open with the pressure above the setpoint, it comes on.

Good to know:

- The scenario `cool-down` had it 15 times and now has none. No recorded run changed.
- In the known swing around the shut-off temperature (ADR 0013) it can still come on, in the moments when the full range is allowed.

### #99 Warnings panel as wide as its tiles, closed when a session ends

- Reactor page at 1920 and 1280 px, with "All" open: the panel is at the left, and rod control is free and works.
- End a session with the panel open: it closes. "All" opens it again, and it then lies over the session end panel.

Good to know:

- The panel is 779 px wide. At 1280 px a row can have six tiles before it reaches rod control; the longest now has five, in the primary loop row. A seventh warning in one row needs another layout.

### #98 A key press on the bypass knob always shows a change

- Secondary loop page, 10 % power: switch the bypass to manual, click the knob and tap an arrow key. "Opening by hand" changes by exactly 1 % at every tap, and the pressure setpoint by 0.1 bar.

Good to know:

- A press counts from what the board reads, not from the exact value behind it. From 21.4 %, which reads 21 %, it goes up to 22 % and down to 20 %.
- At the end of the range nothing changes, as before.
- CRAP above 6: the unchanged `keyDown` 9.

### #100 Reference card "Heat-up" over the empty part of the desk

- Primary loop page, "?" on "Pressure", at 1920 × 1080 and 1280 × 720: the card opens below the lamps of "Pressurizer", covers no reading, lamp or button, and is whole in the window.

Good to know:

- At 1280 × 720 only 6 px are left below the card. A browser with wider fonts wraps the header and then cuts it off at the bottom, over the "RHR on" button.
- With the Tab key, the close button now comes after the controls of "Pressurizer" and no longer right after the "?" button. Closing puts the focus back on the "?" button.

### #87 Reference card: scram and block limits

- Reactor page, "?" on "Protections", at 1920 and 1280 px: the ten scrams with their limits, the four withdrawal blocks and the rule for the scram reset. Is it clear and complete?
- With the card open, the Block buttons, the scram reset and rod control are free and work.

Good to know:

- The card is over the neutron readings and the core display. At 1280 × 720 it is whole in the window.
- "Overpower delta T" of #89 is the tenth scram.
- A test compares every limit and block point with the engine, and fails when a scram is added that the card does not list. The page is `docs/plant/protections.md`.
- To what each withdrawal block applies is fixed text, checked by reading the engine and not by a test.

### #110 Steam safety valves: the real flow of each step

- 10 % power, raise it to about 30 % and shut the bypass by hand: the steam relief valve opens, then one step of the safety valves, and the pressure settles near 79 bar.

Good to know:

- The first step passes about 393 kg/s when it opens at 82.7 bar; it was 382.
- The 3 % above the setting is taken on the gauge pressure, so the first step is rated at 85.2 bar absolute.
- No recorded run and no expected value of a golden or edge run changed.

### #101 Condenser cooled by four cooling water pumps

- Page "Condenser" at 10 % power: 17 mbar, 15 °C and 51.5 m³/s. Stop the pumps one by one: the pressure rises to 25 mbar with one left. With the last one the lamp reads "Bypass shut off" and the status "BYPASS SHUT OFF: CONDENSER NOT COOLED".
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

- Secondary loop page, plate "Steam relief valve" at the top of the third column, at 1920 and 1280 px: in automatic the line "Opens by itself from 78.6 bar", in manual the knob.
- Hot standby, switch to manual and open the valve: steam pressure and coolant temperature fall, and the lamp and the alarm "Steam relief valve open" come on.
- Back to automatic below 78.6 bar: the valve shuts at once.

Good to know:

- The alarm of a valve opened by hand sets the playback speed back to 1×, as every new alarm does.
- The valve has no travel time, by hand or in automatic.
- No recorded run and no expected value of a golden or edge run changed.
- CRAP above 6: `control` and `Scale` 7, both not changed in what they do.

### #102 Air in the condenser, and three vacuum pumps

- Cold shutdown, page "Condenser": 1013 mbar with the needle at the end. Switch the three vacuum pumps on and play at 300×: about 169 mbar after some 53 minutes of plant time.
- A pump put on STANDBY in a condenser full of air starts at once: its lamp reads "Running" and the switch stays on STANDBY.
- 10 % power: about 23 mbar, where it was 17 before there was air.

Good to know:

- Two pumps balance the leak of 0.02 kg/s (A) at about 6 mbar of air, on top of the steam.
- With the pumps off, the pressure can read a little above 1013 mbar when the condenser warms up: only the leak stops at the atmosphere, the air already in it expands.
- The bounds of the edge run `cooling-water-lost` with four pumps went from 23 to 27 mbar to 29 to 33 mbar, approved by the owner on 26 December 2026. No recorded run changed.
- CRAP: no method above 6.

### #103 Condenser shut-off of the bypass on low vacuum

- Cold shutdown: start the cooling water pumps and the vacuum pumps. The status goes from "CONDENSER NOT COOLED" to "NO VACUUM", and after about 55 minutes of plant time, below 150 mbar, to "COOLANT COLD".
- Heat up without the vacuum pumps: the warning "Pressure high" in the row "Condenser" comes on at 290.4 °C, the lamp of the condenser on the overview lights, and the steam relief valves hold the pressure.
- Page "Condenser": the pressure scale is yellow from 135 and red from 169 mbar.
- Primary loop page, "?" on "Pressure", at 1280 × 720: the card has the steps for the cooling water and the vacuum pumps, and covers no button.

Good to know:

- #101 had made the heat-up card so wide that it covered the RHR buttons at 1280 px; shorter text corrected that here. It is still about 41 px too tall for a window of 720 px (Q103.1).
- The status keeps "CONDENSER NOT COOLED" for lost cooling water; air has its own text, "NO VACUUM".
- The tile reads "Pressure high", as the full name does not fit; the event log has "Condenser pressure high".
- New golden run `pull-vacuum` and edge run `heat-up-no-vacuum`. No existing recorded run or expected value changed.
- CRAP above 6: `approachByDilution` 10, `control` and `Scale` 7. `unblocked` got no score, as the tool could not match its coverage.

### #111 No steam relief flow below atmospheric pressure

- Cold shutdown, secondary loop page: switch the steam relief valve to manual and open it. The opening, the lamp and the alarm show an open valve, the steam flow stays 0 and the pressure does not fall because of it.

Good to know:

- The flow fades in over the first 0.001 bar above 1.013 bar (A). With a plain cut-off the steam and feedwater flow on the board switched between 0 and about 4 kg/s several times a second on a heated plant at the atmosphere. The coordinator chose this; ADR 0013 has the reason.
- No recorded run and no expected value of a golden or edge run changed.
- CRAP: no method above 6.

### #105 Hotwell and condensate storage tank, with makeup and reject

- Page "Condenser", 10 % power: hotwell 50 %, tank 1700 m³. Put makeup on OPEN: the hotwell rises and the tank falls; back on AUTO it passes nothing. The same the other way with reject.
- Overview: the hotwell with its level is below the condenser, and the feedwater line starts there.
- 10 % power, stop all cooling water pumps and open the steam relief valve fully by hand: the tank is empty after about 1 h 55 min of plant time, the hotwell some 7 minutes later, and the feedwater then stops.

Good to know:

- Every golden and edge run now checks at every second that the water of the steam generators, hotwell, tank and what was lost to the atmosphere adds up.
- The water has one density, 1000 kg/m³ (A).
- New edge run `condensate-runs-out`. No recorded run and no existing expected value changed.
- CRAP above 6: `approachByDilution` and `runScenario` 10, `check` 9, `play`, `Scale` and `equipmentCommand` 7. `Overview`, `lamp`, `link` and `available` got no score, as the tool could not match their coverage.

### #108 Session limit: steam generators dry

- 10 % power, stop all cooling water pumps, open the steam relief valve fully by hand, 300×: after about 2 h 11 min of plant time the session ends with "Steam generators dry" and 55.0 t of water left. With makeup on SHUT it takes about 27 minutes.

Good to know:

- The limit is on the water alone, without the steam: 55 t of the 220 t at no load (A).
- The board has no reading of the water in the steam generators, so nothing on it shows this limit coming. The low level scram of M2.4 will come before it.
- Before this ticket the simulator stopped with an error when the steam generators ran dry.
- In `condensate-runs-out` the end changed, as the ticket asks: it now runs until the session ends. No recorded run changed.
- CRAP above 6: `runScenario` 10, `check` 9, `play` 8, `equipmentCommand` 7.

### #107 Warnings for the hotwell and the storage tank

- Page "Condenser": the hotwell scale is yellow below 30 % and above 70 %, the tank scale below 901 m³ (53 %).
- Hot standby, makeup on OPEN and reject on SHUT: after about 7 minutes of plant time the warning "Hotwell high" comes, and the lamp of the hotwell on the overview lights.
- 30 % power, shut the bypass by hand: "Hotwell low" comes about 5 minutes after the steam safety valve opens.

Good to know:

- The tank has no part on the overview, so its warning lights the lamp of the hotwell.
- The expected alarms of `cooling-water-lost` and of the bypass shut by hand got "Alarm: Hotwell level low" as last line, as approved. No recorded run changed.
- CRAP above 6: `Scale` and `equipmentCommand` 7. `Overview`, `lamp`, `link` and `unblocked` got no score, as the tool could not match their coverage.

### #109 Cool down on the steam relief valves without a condenser

- Hot standby, stop the four cooling water pumps: the bypass shuts and its status text gives the cause. Put the steam relief valve on manual at about 3 % and open it further every ten minutes, to hold about 14 kg/s of steam: the coolant cools at about 28 K/h and the storage tank falls. Below 177 °C and 30 bar residual heat removal can take over; then shut the relief valve.
- Or look at the report: `pnpm sim relief-cool-down`, then `pnpm sim:view relief-cool-down`.

Good to know:

- Measured: residual heat removal takes over after 4 h 11 min. Over any half hour, after the first, the rate is 27.6 to 29.9 K/h; the first half hour is slower, about 22 K/h. 227 t of steam is lost: 177 t from the tank, 36 t from the hotwell and 14 t from the steam generators.
- ADR 0012 marks M2.2 as done: both parts of its "done when" hold.
- New recorded run `relief-cool-down`. No existing recorded run or expected value changed.
- CRAP above 6: `approachByDilution` 10, not changed here.

### #106 Feedwater heating, shown and counted in the energy balance

- Page "Condenser" at 10 % power: "Feedwater heating" reads about 73 MW; after raising power to 30 % about 300 MW. In cold shutdown it reads 0.
- Open the steam relief valve fully by hand at 10 % power: after about five minutes the bypass is shut, and the heating has gone from 73 to about 146 MW with the feedwater flow. Up to about half open it hardly moves, as the bypass closes by as much.

Good to know:

- Every golden and edge run now checks the heat balance of the secondary side at every second, within 1 % and 1 MJ.
- One gap is left, reported under its own name in the snapshot and not on the board: while the bypass is still shutting after the last cooling water pump stops, nothing takes the heat of the steam. 202 MJ from 10 % power, 2015 MJ from 30 %. The coordinator chose to name it rather than count it as cooling water.
- Hotwell water warmer than the condenser would be holds the condenser at its temperature, after a scram or a trip for example. The cooling water then takes less heat than belongs to that temperature: up to about 2000 MW less just after all pumps trip at full power, 1300 MW after a scram and 90 MW in a cooldown (measured by the ticket worker). The balance closes, as it counts what the steam gives off, but the condenser reads too warm there.
- The tank stays at 12 °C, so the heat of rejected water is gone there.
- The time limit of the test `condensate-runs-out` went from 30 to 120 s, as it came close on a busy machine. No recorded run and no expected value changed.
- CRAP above 6: `runScenario` 10, `check` 9, `play` 9.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30. The layout of the reactor panel is done: the owner finished it on 25 December 2026, for 1920px and 1280px wide.

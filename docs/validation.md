# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35), those of #76, #78 and #79 in ADR 0007 and ADR 0013, those of #86, #90, #91 and #93 in #97, #100, #99 and #98, those of #102 in ADR 0014, that of #104 in #111, that of #103 in [#112](https://github.com/NarubyRiverlione/pwr-simulator/issues/112), and those of #105 in ADR 0014, with one part left for M2.3 in ADR 0012. That of #149 is in ADR 0018, those of #170 in ADR 0021, those of #173 and Q181.2 in ADR 0022, Q174.1 to Q174.12 and Q199.1 in ADR 0023, Q192.1 and Q200.1 to Q200.3 in ADR 0007, and Q181.1 is [#188](https://github.com/NarubyRiverlione/pwr-simulator/issues/188). Those of #115, #116, #118, #119 and #120 are answered under their Good to know. New ones are listed here.

- **Q58.1** At 1280 px with the Procedure panel open, the 1/M plot needs about 80 px of scrolling (the core display there needs about 400 px too). Good enough?
- **Q157.1** The ticket calls 1e-10 A the block point of the source range (P-6). In the engine it is 1 × 10⁻⁴ % power (A), which is 1.0e-9 A, and the board gives that. Keep it, or a ticket to move the block point?
- **Q157.2** The gauge of the intermediate range has no numbers on its scale, so it looks the same as before. Good enough, or marks in amps?
- **Q123.1** Both lines of residual heat removal go to the reactor. In a real plant it draws from the hot leg. Keep it simple, or draw it from the hot leg? Proposal: keep, as on the primary overview.
- **Q123.2** Reject is drawn from the hotwell straight to the storage tank, but in the engine it needs a running condensate pump. Draw it behind the condensate pumps? Proposal: keep, as on the secondary overview.
- **Q162.1** The warning tile reads "Lube oil low", short like "Hotwell low"; the tooltip and the event log say "Lube oil pressure low". Keep?
- **Q164.1** When the gland steam shuts by itself, "Gland seal lost" stands until the valve is opened again, as "Turning gear tripped" does, also when SHUT is pressed. Good? Proposal: yes.
- **Q164.2** The gland steam pressure reads 0 below 8 bar of steam and 100 mbar from there, with nothing in between. Good enough? Proposal: yes, it shows only whether the glands are sealed.
- **Q164.3** Since #169 the turning gear can start from 0.3 bar of lube oil, but the warning comes on below 0.8 bar while the rotor turns. So a quick start lights "Lube oil low" for a moment. Keep? Proposal: keep, the procedure waits for the full pressure.
- **Q165.1** "Pressurizer pressure low" comes on in every cool down, though the operator does nothing wrong. Avoiding it needs an engine change. Keep? Proposal: keep, the Watch list of chapter 8 says it is expected.
- **Q165.2** Step 1 of the cool down is about 20 setpoint changes by hand, a tenth every 10 minutes. Faster steps light "Bypass near its limit". Good enough? Proposal: yes.
- **Q165.3** After chapter 8 the cooling water pumps, a condensate pump, the deaerator heating and the start-up feed pump still run, while the preset "Cold shutdown" has them off. Add a step? Proposal: no, the End list says so.
- **Q179.1** With several causes, a refused RESET names one: first "rotor not on turning gear", then overspeed, condenser pressure, lube oil pressure, scram, no cooling water pump, isolation valves shut. Good? Proposal: yes, the next one shows once the first is solved.
- **Q179.2** The overspeed test is accepted within 5 rpm of 3000, also for a moment while the rotor coasts down through 3000 rpm after a RESET. Good? Proposal: yes.
- **Q181.3** A run-up without reactor power also raises "Pressurizer pressure low", as the coolant keeps cooling. ADR 0021 does not name it. Keep? Proposal: keep, the plant really cools down.
- **Q185.1** With the breaker open the reference temperature follows the formula too: about 291.9 °C at 3000 rpm, 291.7 °C at rest. Good? Proposal: yes.
- **Q185.2** For the warning the bypass counts as shut below 0.5 % opening, and as open again from 1 % (A), so that it does not flicker. Good? Proposal: yes.
- **Q187.1** After a trip at 20 % turbine load "Pressurizer pressure high" comes on, at 160.6 bar at most, while the bypass takes over the steam. No valve opens and there is no scram. Keep? Proposal: keep, it is true.
- **Q159.1** With the larger touch buttons three pages scroll on an iPad in landscape (745 px high): steam generation 834 px, primary loop 878 px and secondary loop 946 px. Good enough, or smaller buttons there? Proposal: keep the 44 px, scrolling is easy on touch.
- **Q159.2** Shutdown banks opened by hand are folded again after a page change. Keep, or remember it? Proposal: keep.
- **Q191.1** Trimmed 5 rpm in the direction of its offset, the turbine is up to 5.4 rpm off 3000, and the overspeed test is refused with "turbine not at 3000 rpm" (limit 5 rpm, A). Good? Proposal: yes, nobody needs that trim for the test.
- **Q205.1** The notice names no person or organisation behind the site, only the mail address. The GDPR asks for the identity of who is responsible. Add a name? Proposal: yes, the name you want to be public.
- **Q205.2** Several browsers no longer have "Do Not Track", so the notice also names a content blocker as a way to opt out. Good enough, or a switch "Do not count my visits" on the privacy page? Proposal: good enough for now.
- **Q168.1** The ticket did not describe these details, and they differ from the prototype. Which ones should follow it? In the header the title, version and welcome stand on one line at the left, not centred on two. The chapter titles of the guide are centred, not at the left. The bar beside the chapter in view is blue, not amber. At 1920 px the frames of the preset and the history are stretched, with their buttons in the middle. The text for a start of your own lacks "Choose an exercise to get one."
- **Q208.1** The separator outlet temperature was on the secondary overview only, so the board no longer shows it. Leave it out, or add it to the plate "Reheater" of the page "Turbine"? Proposal: leave it out, there is nothing to act on.
- **Q208.2** "Off reference" turns yellow with the breaker closed, also while the bypass is open. The warning "Coolant off programme" waits until the bypass is shut. Make them the same? Proposal: yes, yellow only when the warning can come.

## To check per ticket

### #208 Secondary overview: real shapes, level strips and fewer readouts

- The secondary overview at 1920 and 1280 px against the prototype, at 100 % power and in cold shutdown. The water is a little greyer than in the prototype: it has the colour of the plant diagram.
- A ramp up and down on this page: do the strips and "Off reference" draw the eye soon enough, and do you miss a number?
- The breaker: lifted and grey before synchronising, flat and green after it.
- The steam relief valve open: a plume on its vent.
- The plant diagram on the landing page and in the guide looks as before; its pipes now share their style with the overview.

Good to know:

- The overview no longer shows whether the reheater steam is on. The page "Turbine" does.
- On an iPad held upright the drawing is small, as before: it is as wide as the window.
- An open safety valve is green, as every open valve; the lamp of the steam generators and the red tile in the header give the alarm.
- The prototype stays on the local branch `poc/secondary-shapes`.
- No CRAP score is above the threshold.

### #203 Procedure, overview and scenarios for 100 % power

- Chapter 7 "To 100 %": follow it on the board, from the end of the load part of chapter 6. From step 1 to full load is about 25 minutes of plant time. "Cool down" is now chapter 8.
- Load the preset "100 % power" and open the procedure: it shows chapter 7 at its End.
- (Redrawn in #208, check it there.) Secondary overview, on the bypass and at 100 %: the two heaters, the separator and the reheater with their outlet temperatures, the reheater steam with its valve, and the short arrows that name the other end. The steam to the reheater leaves the main line behind the isolation valve and hops over the bypass.
- The diagram of the complete plant, on the landing page and in the plant guide: the separator, the reheater, both heaters and the dashed extraction lines. Click the new parts: each has its heading in the guide.
- README: what it says about the live version and the `dev` branch.

Good to know:

- After a raise the reactor reads about 101 %, where the preset reads 100 % at the same load. The decay heat has not built up yet, so fission gives a little more; the steam generators get the same heat.
- Load drop from 100 to 50 % without an operator: no scram, the steam relief valve stays shut, the reactor settles near 96 %, and the pressurizer relief valve opens for a moment. The drop is a command for scenarios only; a test checks that the board never sends it.
- Both feed pumps lost at 100 %: scram after 18 s, level off the scale for 19 minutes, least water 138 t; dry is 55 t. One lost: scram on low level after 95 s.
- The figures beside those of the research are in ADR 0023, "On the built engine".
- No existing recording changed. New: `raise-to-100` and `load-drop-50`.
- The way down from 100 % comes with M3.6.

### #207 Engine on load

- Load the preset "100 % power" and play it at the highest speed: it runs smoothly, and the plant behaves as before.

Good to know:

- An engine step at 100 % power now takes two to three times as long as at 10 %, where it was about ten times. The turbine was worked out three times in each step; now once.
- No value changed: over 90 minutes with load changes, the reheater and a trip, old and new differ by less than one part in a hundred million. Nothing was recorded again.

### #201 Start-up feed pump to 60 kg/s

- The knob "Start-up flow" on the page Steam generation goes to 60 kg/s. It turns as fast as before, so from 0 to 60 takes about 14 seconds with a held arrow key.
- Scram at about 30 % power and lose the feed pumps: the coolant dips to about 275 °C. Try to limit that with the flow by hand.

Good to know:

- Recorded again, approved: `feed-pump-lost`. The level is back above 11.5 % after about 13 minutes, where it was 27.
- The golden test of the 100 % preset got a time limit of 120 s. Since #207 it no longer needs it, and #203 took it out again.

### #202 Full power

- The preset "100 % power", now offered on the landing page and at the end of a session: load it and look at the pages Reactor, Steam generation, Secondary loop, Turbine and Generator. Only "Cold shutdown margin low" stands.
- The landing page between 1200 and 1399 px: the buttons of the presets and the history are smaller, so that six presets fit.
- The turbine load goes to 100 %, also from 60 % by hand. The label of the setpoint on the diagram of the reference temperature stands left of its line above 80 %.
- "Heat to steam generators" now runs to 150 %, and the turbine load scale to 110 %.

Good to know:

- Balanced on the built engine, not fitted: 1216 MWe, coolant 309.0 °C, steam 70.35 bar and 1908 kg/s, exhaust moisture 10.4 %, condenser 42.6 mbar, delta T 33.8 K, boron 578 ppm, bank D 58 % out, reactor power 99.98 %.
- The turbine valve needs 70 bar for full load. With the coolant a few tenths of a degree below its reference the load slips just under 100 %.
- "Delta T high" now comes on at 34.8 K and the scram at 36.8 K, for every state.
- In TEMPERATURE mode "Bypass at its limit" is on as soon as the valve is fully open.
- Recorded again, approved: `hold-power-100`. In the edge scenarios the times of `low-flow-delta-t` and the peak of `pumps-tripped` changed.
- Accepted (Q202.1): at 1280 × 720 the pages "Primary loop" and "Secondary loop" scroll 25 and 51 px.
- Accepted (Q202.2): the needles of full coolant flow, an infinite reactor period and a full storage tank stand at the end of their scale.

### #198 Reheater

- The page "Turbine" at 1920 and 1280 px: the plate "Reheater" as the fourth of the lower row, with the lamp, the switch, the low pressure turbine inlet temperature and the exhaust moisture. At 1280 px the names in that row are smaller, and the first cause of a trip has a smaller type. Below 1250 px the row is two by two.
- Switch "Reheater steam" on at load: it rises to full in 10 minutes, and falls as slowly when switched off. A turbine trip ends it at once, and the switch stays where it is.
- The warning "Exhaust moisture high", which stands from about 23 % turbine load until the reheater is on, and its new line in the Watch list of chapter 6.

Good to know:

- At 60 % turbine load, off and on: 715 and 803 MWe, exhaust moisture 14.6 and 8.7 %, reactor power 59 and 66 %. The reheater steam comes on top of the turbine steam, so the reactor gives more for the same turbine load. For the same heat it is worth only a few MWe.
- Its steam follows from the heat that 263 °C asks: 163 kg/s at full load, and about 20 % more for each kg of low pressure steam at 60 %.
- The warning ends below 12 % (A).
- No golden run was recorded again. Four tests now expect the warning in their log.
- On the secondary overview the reheater is a plain link to the page "Turbine". #203 draws it.

### #197 Extraction steam

- The page "Secondary loop" at 1920 and 1280 px: the low pressure heater outlet, the feedwater temperature, and the source of the deaerator heating (outside or extraction), an LCD without a name beside the Heating lamp. "Feedwater heating" is now "Outside heating".
- On the secondary overview only "Reheater" is still grey.
- The figures you approved, on the board: 715 MWe and 59 % reactor power at 60 % turbine load, and a bypass limit of about 52 % of full power.
- Chapters 5 and 6 of the procedure, the plant guide and the reference card "Bypass limit" have the new figures. The step for condensate pump 2 stays, though one pump is enough up to 60 % load.

Good to know:

- Thirteen golden runs were recorded again and the expected values of several golden and edge tests changed, for two causes: feedwater of 105 °C on the bypass, and extraction with 1743 kg/s at 100 % load.
- The check in `scram-restart` is looser: less than 10 kg/s of steam after 60 s, as the coolant now only just reaches the shut-off temperature of the bypass.
- The two edge scenarios just below 50 % reactor power now run at 48 % turbine load, 48.6 % power.
- Assumed values (A) chosen here: heater drains 10 K above the incoming water, 5 K of changeover band and 30 s of catching up in the deaerator, at most a quarter of the turbine flow to one extraction, 1000 kJ/kg in the low pressure drain, and full efficiency at a dryness of 0.95.
- By the law of 4 bar the low pressure heater reaches 144 °C at full load; the research says 141 °C.
- The hidden 100 % preset is not balanced yet: #202 rebuilds it.

### #200 Scram on steam flow above feedwater flow

- The lamp "Feedwater below steam flow" on the Protections panel of the page Reactor, at 1920 and 1280 px. The panel is 20 px taller: at 1280 px Boron and Coolant stand 20 px lower, at 1920 px the startup blocks move by up to 10 px.
- The reference card with the scram limits: one more row and the note on Sizewell B. Its type is smaller in windows up to 800 px high and on an upright iPad.

Good to know:

- No golden run, expected value or band changed. The closest any scenario comes is `feed-pump-lost`: 651 kg/s short of the steam flow with the level below 25.5 %, against the limit of 756 kg/s. After #197 there is still no built test that meets it.
- The steam flow is all that leaves the steam generators, relief and safety valves included.
- With both feed pumps lost at 100 % it comes before the scram at 11.5 %. The runs on that come with #203.

### #199 Bypass on the coolant temperature

- The bypass plate on the page "Steam generation" at 1920 and 1280 px, in PRESSURE, TEMPERATURE and MANUAL. The text in the two columns is a little smaller, so that nothing wraps at 1280 px. In MANUAL the opening knob stands under the PRESSURE column, where the setpoint knob is.
- The scale of "Difference" now runs from -6 to +18 K, here and on the page "Generator".
- In TEMPERATURE the pressure setpoint knob still turns, but moves the valve only once PRESSURE is picked.
- Pressing RESET after a trip with the coolant still hot changes to the settings on load, and moves the valve: a reset turbine counts as not tripped.

Good to know:

- The trial from just below the scram (44 % turbine load, 49.1 % reactor power), over the normal range of steam pressure at the start: no scram and no steam safety valve. The steam peaks at 80.0 to 81.3 bar and the pressurizer at 160.9 to 162.1 bar. The steam relief valve opens 70 to 100 % and stays open, and the pressurizer relief valve opens for 5 s at most.
- Repeated after #197, from 48 % turbine load and 48.6 % reactor power: no scram and no steam safety valve, steam at 80.3 bar and pressurizer at 161.8 bar at most, the steam relief valve 83 % open at most and 69 % after 15 minutes.
- At the first point half of the valve trips open, at the second all of it, and it lets go 1 K below the point (A). The travel time stays 5 s.
- No golden run and no existing test changed. The edge scenario is `trip-on-temperature`.
- "Bypass at its limit" still looks at the pressure setpoint, also in TEMPERATURE. #202 looks at both bypass warnings.

### #196 Prototype: the board additions of M3.4

- Nothing left to check: the layouts are chosen, and ADR 0023 has them. #197, #198 and #199 build them.

Good to know:

- The page "Turbine" was not full, as the ticket feared: the generator has a page of its own since M3.3.
- The fourth plate is tight at 1280 px, where two readings wrapped in the prototype. #198 checks it.
- The scales "Heat to steam generators" and "Difference" are too short for full power and for the bypass in TEMPERATURE mode (ADR 0023).
- No criterion of #197 or #198 names the secondary overview; the layout in ADR 0023 does.
- The values in the prototype were made up, and only the look was tried.

### #192 Warning before the startup scrams, block zone in blue

- The blue of the block zone, beside green, yellow and red, and the gauges of the source range, the intermediate range and reactor power, at 1920 and 1280 px, with their scrams blocked and not blocked.
- The warning "Startup scram near" in the reactor row: on when a startup scram is not blocked in time, off once it is blocked.
- The reference card on the scram limits: one more sentence, and tighter rows on a low window and on an upright iPad.

Good to know:

- The clearing points (A) are 45 000 counts/s and 19 % power, for the warning points of 50 000 counts/s and 20 %. They are not on the reference card.
- No preset starts with the warning on, and the procedure as written never meets it. No golden run was recorded again.
- It is one alarm: once acknowledged, it does not flash again when a second scram comes to its warning point.
- The reports of the scenarios draw the warning points on their graphs too.

### #205 Visitor statistics with Umami

- The page "Privacy", from the link at the right end of the header of the landing page: is every sentence true for you?
- Before the release to `main`: the Umami account is on the plan Hobby and not on a trial of Pro, or the 6 months in the notice are wrong; and mail to `pwr-sim@naruby.link` arrives.
- After the release: a visit of more than 5 minutes shows in Umami with a duration above 0.

Good to know:

- The text differs from the ticket where the documents of Umami do. The IP address is not in the statistics, but Umami and its hosting providers may log it; the location goes down to the city; Umami is a company in the United States. Its data processing addendum applies by itself with the account.
- Checked with the build served as `pwr-sim.naruby.link`, the real script and a mocked receiver: a page view, a heartbeat and an error with its version, nothing with Do Not Track, and no request to Umami on another host.
- Changing pages on the board counts no extra page views.
- The stack trace of an error on the live site is minified, as the build has no source maps.
- With Do Not Track the browser still fetches the script of Umami, which then sends nothing.

### #168 New layout of the landing page and the plant guide

- Both pages at 1920 and 1280 px, beside the prototype. The coordinator compared screenshots of the two: the same layout, with the differences of Q168.1.
- The cover of "Start": it lifts for the pointer and for the tab key, and one click starts.

Good to know:

- "First start-up" is preselected, so "Start" alone gives hot standby without xenon. "Choose" then opens at 100 % and 24 hours.
- Makeup and reject both open the hotwell, which marks all three in the diagram. "To the diagram" goes back to the hotwell.
- The pipes to the air at the steam relief and safety valves went with their valves.
- Decided by the owner: the guide keeps its text on the high and low pressure part of the turbine, as it describes the plant, and the pressurizer relief and safety valves stay out of the diagram (Q168.2, Q168.3 and Q123.3).
- The cover is a component of its own, `src/board/CoveredButton.tsx`, on "Start" only. #194 can use it.
- The eight layout tests on "High pressure" that failed on the devboxes, for their wider font, are gone with the second turbine.

### #191 Random speed offset of the turbine

- The page "Generator" with the turbine at 3000 rpm: at 1× the light of the synchroscope creeps round, and the slip reads 0.2 to 0.4 rpm, fast or slow. ARM after one and after two presses of RAISE.

Good to know:

- After one RAISE with an offset of -0.4 rpm the longest wait for ARM is about 101 s, where the documents say up to 100 s: the speed control stands about 0.008 rpm under its target, as before.
- "Restart this preset" keeps the offset, every other start draws a new one. Scenarios have none, so no golden run changed.
- CRAP above 6: `speedCommand` 8 and `generatorCommand` 7 in `src/engine/engine.ts`, neither changed by this ticket.

### #159 Smaller screens and iPad layout

- On a real iPad in Safari, held both ways. So far it was only seen in Chromium with emulated touch, at 1180 × 745 and 820 × 1105.
- The reactor page at 1280 px: the marker "Shutdown banks: all out" beside the control banks, and the 1/M plot with its buttons below the readouts.

Good to know:

- Opened by hand with all rods out, the shutdown banks stay open until they are folded by hand. A rod that goes in ends that, so they fold again once all are out.
- The 1/M chart went from 301 to 453 px wide at 1280 px, and from 216 to 368 px on the iPad in landscape. The reactor page there went from 1154 to 948 px high with the banks folded; at 1280 px its height is the same.
- On touch, "?" and "Show plot" / "Show core" look 28 px high but take a touch over about 48 px. The litre positions of the boron switch are unchanged, and small.
- The upright layout applies to every window from 700 to 1099 px wide, with a mouse too.
- Corrected with it, as they broke at the iPad sizes: the place of `ρ` and `T` in the header, the plates of the turbine page and the reference cards.
- In landscape the card with the scram limits ends below the window, so the page has to scroll for it.

### #193 Reactivity and period in the header

- The readouts `ρ` and `T` in the header at 1920 and 1280 px, on the reactor page and on both overviews. They stand under the playback speed, in the empty middle of the row of alarm tiles: inside the first row they made the header 28 px higher, and pages no longer fitted at 1280 px.

Good to know:

- Their accessible names are "Current reactivity" and "Current reactor period", apart from those on the Neutrons plate. The tooltips are "Reactivity" and "Reactor period".
- A sixth red alarm tile, or a window much narrower than 1280 px, could run into the readouts. A layout test fails when they overlap at 1920 or 1280 px.

### #187 Procedure, overview and golden runs for generator and load

- Follow chapter 6 "Synchronising and load" on the board, from the end of chapter 5, which is "Turbine run-up" now. So far it was only followed on the engine, by a test.
- The secondary overview at 1920 and 1280 px, with the breaker open and on load: the generator with the breaker lamp and the electrical output, and the grid. A click on the generator opens its page.
- The diagram of the complete plant: only the separator and reheater still say "Not installed yet". A click on the generator opens its new part in the plant guide.

Good to know:

- Step 12 borates 1000 L to bring the rods out, decided by the owner: from 745 to 776 ppm, bank C from 76 to 99 % and D from 20 to 43 %. The switch has no 1000 L, so the step presses "Stop" at 1000 L. The research (`docs/research/generator-and-load.md`, section 5) still says that boron brings the rods out after diluting, which is wrong.
- Moving rods in while the bypass is still open can bring reactor power below 10 %. The two startup blocks then come off and the reactor scrams at 25 %. Chapter 6 warns of it.
- Held at 60 %, the rods stand for about three hours and then go out about 6 % an hour, for the xenon.
- Golden `load-up`: bypass shut at about 12 % load, coolant at most 1.2 K off the reference, 865 MWe at 64.8 % reactor power, no alarm. `trip-low-load`: trip at 20 % load, no scram, steam at most 78.1 bar. `trip-high-load`: trip at 60 %, scram, at most 78.2 bar.
- A test cools down a plant that comes from the end of chapter 6.
- M3.4 changes figures in chapter 6, the plant guide and the three golden runs.

### #156 Long engine tests run close to their timeout

- The xenon peaks of 4250 and 3040 pcm, after a trip from 80 and 50 %, are now checked on the iodine and xenon module, fed for ten minutes with the power of the engine. The peak after a scram from full power, 5030 pcm at 8.5 hours, is also still checked on a run of the whole engine. Module and engine differ by 3 pcm at most.
- The test of the cold shutdown margin warning looks once a second instead of every step. The boron moves 0.02 ppm in that time, against a tolerance of 0.5.

Good to know:

- On the slowest machine `pnpm test` failed three times out of three in 210 to 243 s, and now passes three times in 103 s. `pull-vacuum` takes 34 s of its 60, was 56 to 73.
- 21 long tests moved, with the same checks and limits. On GitHub they run beside the edge scenarios, and `test` moves only when both pass (decided by the owner). The golden runs take about 50 s longer there, 186 s in all.
- `pull-vacuum` and the whole xenon run go after the other golden runs, by themselves.
- The longest unit tests take 9 to 10 s there, so there is little room under the limit of about 10 s in the ticket.

### #185 Reference temperature and the warning Coolant off programme

- The plate "Reference temperature" on the page "Generator" (key 8) at 1920 and 1280 px: with the breaker open, on load, and with the warning, when the dot is yellow.
- "Reactor" and "Primary loop" have the reference temperature beside the coolant average. On "Reactor" at 1280 px these two have smaller letters.
- The warning tile "Coolant off programme" is in the row of the reactor.

Good to know:

- Loading to 30 % at 5 %/min without moving the rods: the warning at 15 % load, withdrawal blocked below 288 °C at 20 %, and 278.6 °C against a reference of 296.9 °C at the end, without a scram.
- The scripted operator of the edge scenarios loads at 5 %/min and falls up to 3.2 K behind, so the warning comes in several of them. The owner approved it as the first of three alarms in `isolation-shut-above-half`.
- A coolant that is off the diagram, as in a cold plant, holds the dot at its edge.
- CRAP above 6: `speedCommand` 8, `generatorCommand` 7, both not changed here.

### #186 Scram on a turbine trip above 50 %

- The reference card of the scrams has a row "Turbine trip". At 1280 × 720 the card has 4 px less space above its tables and notes, to fit.
- On load above 50 % reactor power, press TRIP: the reactor scrams at once, with the cause "turbine trip" and without the red "Turbine trip". Also while paused, which brings playback back to 1×.

Good to know:

- When a scram condition of the reactor stands at the moment of the trip, that one is the cause and not "turbine trip".
- Just below 50 % there are two edge scenarios, both from 49.3 % and without a scram. By hand: relief valve 45 % open at most, 79.5 bar. Isolation valves shut, so no bypass: relief valve fully open, one safety valve, 82.6 bar.
- Isolation valves shut at 57.4 %: scram, relief valve 58 % open at most, 79.8 bar, no safety valve.
- Three tests in `src/engine/core/xenon.test.ts` take 31 to 36 s on a slow machine, over their limit of 30 s, also without this change. They pass on the laptop.
- CRAP above 6: `speedCommand` 8, `generatorCommand` 7.

### #184 Synchronising: speed trim, synchroscope and check relay

- The page "Generator" (key 8) at 1920 and 1280 px, from "10 % power": RESET, 3000, RAISE twice, ARM. The breaker closes at the next 12 o'clock.
- The ring of 24 LEDs, with only the green one at 12 o'clock lit on the grid, and the wording of the refusals on the LCD, the same as in the header.

Good to know:

- The synchroscope follows up to 10 rpm of slip (A). Further off, and at the start of every preset, it rests at 6 o'clock (A).
- A speed within 0.05 rpm (A) of the band counts as in it, so that a trim to 3001 or 3003 rpm is accepted.
- A trim past 2995 or 3005 rpm is refused with a message.
- The eight tests of the plant diagram that fail on DevBox pass on GitHub.
- CRAP above 6: `speedCommand` 8, `generatorCommand` 7.

### #183 Generator breaker, turbine load and electrical output

- The page "Generator" (key 8) at 1920 and 1280 px, with the breaker open and on load. Its plates "Generator breaker" and "Turbine load" stand in their places of the chosen layout.
- From "10 % power": RESET, 3000, ARM, then load with the knob, the rate and HOLD LOAD. OPEN above 10 % load is refused with "unload first".
- On "Heat to steam generators" the yellow and red marks move up with what the turbine takes.

Good to know:

- Electrical output is 61 MWe at 5 % and 866 MWe at 60 % turbine load, accepted by the owner. The ticket had 64 and 878, from the lower condenser pressures of the research.
- Isolation valves shut at 30 % load, reactor at 35 %: the turbine trips and the breaker opens within a second, the relief valves open 53 % at most, 79.7 bar, no safety valve and no scram.
- The bypass left in manual while loading to 20 %: the reactor goes to 31.1 %, against 23.6 % in automatic.
- Loading without rods cools the coolant below 288 °C. A fast load to 60 % without rods ends in the scram on low pressurizer pressure.
- With too little steam pressure the turbine valve goes fully open and the load stays below the setpoint.
- HOLD LOAD does nothing with the breaker open; the setpoint and the rate can be set then. ARM clears the picked speed. While paused the turbine load follows ARM and OPEN only at the next step.
- CRAP above 6: `PagePanel` and `generatorCommand`, both 7.

### #188 Plant diagram: the turbine side is built

- The diagram on the landing page and in the plant guide, at 1920 and 1280 px: the isolation valves, the turbine valve, both turbines and their steam are drawn as built. The separator and reheater, the generator and the grid stay grey with "Not installed yet".
- A click on the turbine valve or a turbine opens "Turbine" in the plant guide.

Good to know:

- The turbine valve and both turbines are one part to click, as the guide has one text for them. That text now has a heading of its own, with "Back to the diagram".
- The isolation valves moved: they are now before the branch to the bypass, as in the plant (ADR 0021). They cannot be clicked, as the guide has no heading for them.

### #182 Prototype: the page "Generator"

- Nothing left to check: the layout is chosen, and ADR 0022 has it. #183 to #185 build it.

Good to know:

- The prototype is on the local branch `prototype/generator` (`?variant=A` to `D`, D is the choice, with `&state=open`, `load` or `warning`).
- With the reference temperature added, "Reactor" at 1280 × 720 scrolls 128 px instead of 105. "Primary loop" stays at 14 px.
- The board has no row of page buttons, so until #187 links the overview to it, the page "Generator" opens with key 8 only.

### #181 Procedure, overview and golden runs for the turbine run-up

- Chapter 6 "Turbine run-up" of the procedure, followed on the board from "10 % power", with the overspeed test. The cool down is chapter 8 since #203.
- The lamp "Turbine trip" on the secondary overview, under the turbine speed.
- The Start of the cool down: after a run-up, TRIP first and wait about 80 minutes for the turning gear.
- The short part "Turbine" in chapter 3 of the plant guide. The full manual is #152.

Good to know:

- Two new golden runs, `run-up` and `turbine-trip`, and the edge run `run-up-without-power`. No existing recorded run changed.
- At 10 % power the bypass goes from 20.8 to 18.0 % when the turbine is at 3000 rpm; the steam flow of the plant stays 158 kg/s.
- From hot standby without reactor power the turbine holds 3000 rpm for the 30 minutes of the run, while the coolant falls to 270.5 °C and the steam pressure to 55 bar.

### #180 Coast-down: standby and shaft oil pump, jacking oil

- The page "Turbine" at 1920 and 1280 px: the plate "Lube oil pump" is a quarter wider than the other four, for its three buttons.
- A coast-down on STANDBY from 3000 rpm: the lube oil pump starts 77 s after the trip, the jacking oil pump after 34 minutes, and the turning gear engages after 81. No warning comes.
- Two assumed values: the jacking oil pump needs 0.3 bar of lube oil, and it starts again at 595 rpm, 5 below where it stops.
- Step 6 of the heat-up in the procedure now waits for the lube oil pressure before the jacking oil pump.

Good to know:

- To put a lube oil pump that started from standby back on standby, press OFF or ON first and then STANDBY. Below 2700 rpm it starts again within 3 s.
- With the lube oil pump OFF the switch of the jacking oil pump goes OFF too, so it has to be switched on again afterwards.
- With the lube oil pump off at low speed, jacking oil and turning gear now stop after 7.3 s instead of about 1 s, as they need the pressure and no longer the pump.

### #179 Turbine trips, the red alarm and the overspeed test

- The plate "Turbine trip": the first cause reads NOT RESET at the start, NONE after RESET, BY HAND after TRIP, and otherwise the protection, such as OVERSPEED or NO COOLING WATER PUMP.
- The red tile "Turbine trip", second in the row, at 1280 px. Not after a trip by hand.
- The overspeed test: from 3000 rpm it trips after a minute, at 3300 rpm.

Good to know:

- The isolation valves count as shut from the moment their switch is at SHUT, so the turbine trips before the steam fades. ADR 0021 says so.
- With the seals lost at 3000 rpm and 10 % power it takes 43 minutes until the turbine trips on condenser pressure. The relief valves take the steam from about 18 minutes.
- Highest steam pressure in the five new edge scenarios: 79.4 bar, below the safety valves.
- A trip by a protection has one line in the event log, that of the alarm.
- While paused, a switch that trips the turbine does so at once; the alarm comes with the next step.

### #178 Turbine run-up: reset, speed control, turbine valve and rotor

- The page "Turbine" in layout B during a run-up, at 1920 and 1280 px: from "10 % power" press RESET, then 3000. It takes 10 minutes of plant time.
- The turbine valve reads 1.0 % at 3000 rpm from 10 % power, and 1.1 % at a lower steam pressure. ADR 0021 says about 1.1 %.
- The lamp of the turning gear reads "Disengaged" above 5 rpm while its button stays ON, and "Engaged" again when the rotor comes to rest.

Good to know:

- At 10 % power the turbine takes 21.5 kg/s to hold 3000 rpm. The coast-down takes about 81 minutes: 2700 rpm after 1.2 minutes, 600 after 34 and 100 after 71.
- Two assumed values that the ADR does not have: the speed control makes up a difference in 5 s, and there is no windage up to 5 rpm, so that the run-down from the turning gear stays 30 s.
- The turning gear still cannot be switched off with gland steam open, also while it is not engaged.
- The turbine speed is rounded now instead of rounded up, on the secondary overview too. It reads 0 only when the rotor stands still.
- Until #179 there is no protection: with the isolation valves shut the speed control opens the turbine valve further and further.

### #171 Status LCD: a fourth message pushes the page down

- The header at 1920 and 1280 px with four messages: SCRAM in "Cold shutdown", then turning gear ON. The page does not move.
- Two columns only from 1850 px wide; the ticket did not give a width. Between 1600 and 1850 px there is now one column with smaller letters.
- The letters of the LCD are smaller below 1850 px (0.65 rem; it was 0.7 rem below 1600 px), and the first header row has slightly tighter gaps below 1600 px.

Good to know:

- At most four messages can stand at once: the refusal, the joined withdrawal block, the control banks and the bypass.
- At 1280 px all three withdrawal causes together take two lines, and the last message is then reached by scrolling in the LCD. The longest refusal, of a feed pump with two causes, can wrap too. The refusal stays readable.

### #177 Entropy and the two turbine sections

- Nothing on the board. The computed figures match the published ones: 801, 727 and 641 kJ/kg at 30, 85 and 254 mbar without the separator, and both sections of the published balance.

Good to know:

- The published balance has its inlet steam at 2785 kJ/kg, 2.6 above saturated steam by IF97. The test takes the published figure.
- The turbine reads saturated steam from a table made from IF97, as the equations themselves would double the time of an engine step. The table is within 0.005 kJ/kg of them.

### #176 Main steam isolation valves

- The "Steam" plate on "Steam generation" at 1920 and 1280 px. At 1280 px the buttons sit under the lamp, and the gaps in the plates "Steam" and "Steam generators" are tighter so that the page does not scroll.
- The isolation valve on the secondary overview, which opens "Steam generation".
- Two new steps in the procedure: step 8 of the heat-up and step 6 of the cool down.

Good to know:

- No recorded run changed. Recording anew on the unchanged base rewrites four golden files within tolerance: older drift, left alone.
- The glands stay sealed during the 5 s of travel, until the valves are fully shut.
- The deaerator heating and the high pressure heater still work with the valves shut, as ADR 0013 and 0015 have them.

### #175 Prototype: the run-up on the Turbine page

- Nothing left to check: the layout is chosen, and ADR 0021 has it. #178 builds it.

Good to know:

- The row of support systems is narrow at 1280 px, and the longest first cause, "no cooling water pump running", was not tried in the prototype. #178 and #179 check it.
- The switch of a pump and its lamp have to be told apart from now on: a pump can be switched ON while its motor is stopped (#178, #180).

### #174 Research M3.4: extraction steam and full power

- The eleven questions are answered in [ADR 0023](adr/0023-extraction-steam-and-full-power.md), and #196 to #203 build it.
- Two criteria are not ticked, as no source was found: a heat balance of Sizewell B, and whether it scrams on steam flow above feedwater flow. The balance is closed against a generic four-loop plant instead. The paper of Hesketh and Muscroft (1990), named under Gaps, may help.

Good to know:

- The load drops and the lost feed come from a throwaway copy of the engine with a simplified turbine: they are to be run again on the built one.
- With the bypass in TEMPERATURE mode a turbine trip from part load was not tried. Ticket 3 has to.
- M3.4 changes what M3.3 builds: 100 % load becomes 1743 kg/s of steam to the turbine instead of 1908, and the electrical output falls.
- Two of the tickets, the new scram and the larger start-up feed pump, need no turbine and could go first.
- Manual 19.0 warms the reheaters with auxiliary steam during the heat-up. Neither this research nor the one for M3.2 takes that step.

### #173 Research M3.3: generator and load

- Nothing left to check: the nine questions are answered in [ADR 0022](adr/0022-generator-and-load.md), and #182 to #187 build it.

Good to know:

- Results marked HACK come from a throwaway copy of the engine with a simplified turbine, not from code that will be built.
- The layout of the new page "Generator" was not tried in a browser: the prototype #182 does that at 1920 and 1280 px.
- It assumes the recommended answers to the questions of #170, which ADR 0021 has taken over.
- Nothing in the manual sections it read contradicts the research on M3.2. Section 7.3 was read only in part.
- The manual asks for at least an hour on turning gear before the turbine rolls; ADR 0020 has no such time.

### #165 Procedure and run from cold with the turbine support systems

- The procedure, chapter 8 "Cool down", followed on the board from "Hot standby": 9 steps, about 7.5 hours of plant time without decay heat.
- Loading "Hot standby" shows chapter 2, although chapter 8 starts from it too.

Good to know:

- The end state of M3.1 is shown by the golden run `heat-up`, with added expectations instead of a new run: turning gear at 5 rpm, both oil pressures, sealed and under vacuum.
- Two new golden tests follow chapter 8 as written, one of them two hours after a scram from full power. The residual heat removal then takes about 12 hours instead of 4, and "Bypass near its limit" comes on.
- No engine change and no recorded run changed.
- No method has a CRAP score above 6.

### #164 Gland steam and the air leak of open glands

- The page "Turbine": the plate "Gland steam" with its valve and pressure, and the tile "Seal lost" in the warnings.
- The procedure, chapter 1, now in 10 steps: oil pumps, turning gear, gland steam at 8 bar, and only then the vacuum pumps.
- From "Hot standby", stop the lube oil pump and wait: the gland steam shuts when the rotor stands, about half a minute later.

Good to know:

- You approved the new recording of `pull-vacuum`: 9 hours instead of 1.5, as the plant has to heat up to 8 bar first. Its time of 50 to 65 minutes counts from the opening of the gland steam.
- The scripted cooldowns break the vacuum just before the steam generators fall below 8 bar.
- The plant guide has one changed text, on the vacuum pumps.
- The air leak now stops at the atmosphere also with a vacuum pump running.
- No method has a CRAP score above 6.

### #169 Turbine oil pumps and turning gear run up and down

- From "Cold shutdown", start both oil pumps and then the turning gear: do the times feel right? Lube oil 5 s up and 10 s down, jacking oil 3 s both ways, the rotor 10 s up (all A).
- The turning gear is refused in the first 2 s or so after both pumps start.

Good to know:

- Stopping either oil pump trips the turning gear about 1 s later, and the log always names the jacking oil, which is lost first. "Lube oil low" lights about 3 s after the lube oil pump stops.
- The condensate and feed pumps still start and stop at once, as ADR 0015 has it.
- No recorded run changed. No method has a CRAP score above 6.

### #163 Turning gear

- The page "Turbine": the turbine speed, the switch of the turning gear, and the limit of 60 bar on the scale of the jacking oil pressure.
- The secondary overview: the turbine speed under the low pressure turbine.
- From "Hot standby", stop the lube oil pump: the jacking oil pump and the turning gear stop with it, "Lube oil low" and "Gear tripped" light, and the first goes out when the rotor stands.

Good to know:

- The rotor runs down from 5 rpm in 30 s (A). You decided on 30 December 2026 to keep this; it is in [ADR 0020](adr/0020-turbine-support-systems.md).
- The speed is rounded up, so 0 rpm means that the rotor stands.
- "Turning gear tripped" stays on until the gear is switched on again.
- No recorded run changed. No method has a CRAP score above 6.

### #162 Lube oil and jacking oil, with the page Turbine

- The page "Turbine" (key 7): the look, the switches, and the scales of the lube oil pressure (0 to 2 bar) and the jacking oil pressure (0 to 150 bar).
- The secondary overview: the lamp for the "Turbine" warnings, at the top right of the low pressure turbine. Is that a good place?
- "Steam generation" at 1280 px: the bypass limit card opens under the steam relief valve now.

Good to know:

- No recorded run changed. No method has a CRAP score above 6.

### #161 Turbine page prototype

- Layout A was chosen on 30 December 2026 and is in [ADR 0020](adr/0020-turbine-support-systems.md). So are your answers on the unit of the gland steam pressure and on what the secondary overview shows.

Good to know:

- The fifth row "Turbine" of the warnings panel fits at 1280 px.

### #160 Research M3.1: turbine support systems

- [ADR 0020](adr/0020-turbine-support-systems.md) says what you decided on [the research](research/turbine-support-systems.md).
- The leak of 1.5 kg/s is chosen for its effect. An EPRI guide suggests less, which would leave about 57 mbar and make gland steam pointless.

Good to know:

- No complete set of values of a 3000 rpm unit was found. Turning gear speed and oil pressures are (A), and the lift oil figure for 3000 rpm was seen only as a search extract.
- The board layout was not tried in a browser.
- The trip setpoints for M3.2 are in sections 5.8 and 11.3 of the Westinghouse manual, to be downloaded by hand.
- Nothing was found on the auxiliary or gland steam of Sizewell B.

### #141 Xenon decisions and M2.6 tickets

- [ADR 0018](adr/0018-xenon-and-a-random-power-history.md) says what you decided. It has about 680 ppm and 615 ppm (critical cold) where the round of questions said 685 and 610.

Good to know:

- The 1000 pcm of the cold shutdown margin is assumed (A): no source was checked.
- #144 ignores a value of `?xenon` that cannot be read. This was not asked.

### #76 Operate the bypass valve

- Turn the knob of the bypass valve by dragging it sideways, and with the arrow keys once it has the focus. Does it feel right?

Good to know:

- There is one knob: it works on the setpoint in automatic and on the opening in manual, as only that one moves the valve.
- A full turn changes the setpoint by 8 bar/s and the opening by 16 %/s (A). The speed goes with the square of the turn, so a small turn is fine.
- A turn of the knob gives one line in the event log, with the value where it ended.
- Lowering the setpoint by much at once cools the plant fast enough for the alarm "Pressurizer pressure low".
- New recorded runs: `steam-by-hand` and `lower-setpoint`. No existing one changed.
- At cold shutdown the heat to the steam generators can show "-0.0 %".
- The worker saw SCRAM wrap at 1280 px with the "Cold shutdown" preset. In Chrome on the Mac it stays on the first row on every page.
- CRAP above 6: `keyDown` 9, `control` 7, and unchanged `approachByDilution` 10 and `Board` 7. `Knob` and `seconds` got no score.

### #86 Reference card: why the bypass limit varies

- The text of the card: is it clear and short enough?

Good to know:

- A test compares the figures on the card with the engine, so a later change of the bypass or the feedwater is noticed. The page is `docs/plant/bypass-limit.md`.
- At 1280 px the open event log covers the bottom of the card.
- With the annunciator unfolded at 1280 px the page scrolled to show the whole card; #91 removes the folding.
- CRAP above 6: `Board` 7, fully covered by tests.

### #87 Reference card: scram and block limits

- The text of the card on "Protections": is it clear and complete?

Good to know:

- The card is over the neutron readings and the core display. At 1280 × 720 it is whole in the window.
- "Overpower delta T" of #89 is the tenth scram.
- A test compares every limit and block point with the engine, and fails when a scram is added that the card does not list. The page is `docs/plant/protections.md`.
- To what each withdrawal block applies is fixed text, checked by reading the engine and not by a test.

### #114 Reference card "Bypass limit" off the steam relief valve

- The rows are tighter and the text is a little smaller. Is it easy to read?

Good to know:

- The card follows the height of the relief valve plate, so it moves about 60 px down when you choose Manual, and back up in Automatic.
- Measured in headless Chromium at 1280 × 720 in manual: 73 px are left below the card, or 21 px if the header wraps to two rows.
- The content of the card is unchanged, and so are all recorded runs. No method above CRAP 6 in the changed files.

### #120 Page "Feedwater" with the feed pumps and the start-up feed pump

- The knob of the start-up feed pump: turned fully it changes the flow by 5 kg/s each second (A). Does it feel right?

Good to know:

- Decided by the owner: "Feedwater temperature" stays that of the water from the feed pumps, after the high pressure heater, also while the start-up feed pump adds water of 12 °C.
- No recorded run changed. Until #121 the feedwater is automatic: the feed pumps fill in what the start-up feed pump does not give.
- "Feedwater flow" is the sum of both paths, "Feed pump flow" that of the feed pumps alone. "Flow set" is what the knob asks, also while the pump is off.
- The mark for the programmed level is on the page "Steam generation" only.
- The high pressure heater on the secondary overview opens the page "Secondary loop", where the feedwater heating is.
- CRAP above 6: `approachByDilution` 10, `runScenario` 10, `Board` 10, `check` 9, `play` 9 and `Scale` 8.

### #121 Feedwater valve by hand

- The knob of the feedwater valve: turned fully it moves the valve by 2 % each second (A); one step is 0.1 %, about 2.3 kg/s. Does it feel right?

Good to know:

- The automatic feedwater is gone. In the scenarios a scripted operator holds the level: one look per 10 seconds, only with commands the board has. It hands over to the feed pumps above 28 kg/s and back below 20 kg/s.
- Hot standby makes 5.2 kg/s of steam instead of 6.0, as the 12 °C water of the start-up feed pump takes more heat than that of the deaerator.
- Recorded anew with the approval of the owner: `heat-up`, `start-up`, `raise-power`, `scram-restart`, `cool-down`, `relief-cool-down` and `steam-by-hand`. In `cool-down` the operator lowers the setpoint in steps of 4 K instead of 8 K below 180 °C, as a second warning "Bypass near its limit" came on otherwise.
- Test expectations changed with the approval of the owner: the final steam flow of `heat-up` (5.1 kg/s), the peak temperature difference of `pumps-tripped` (33.86 K, 1.7 K short of the scram), and the order of two alarms after a scram with the bypass shut.
- In Chrome at 1280 × 720 the card "Heat-up" ends about 26 px below the window on "Primary loop", so its last step needs a scroll. It was as high before this ticket.
- CRAP above 6: `approachByDilution` 10, `feedCommand` 9 and `createPrimaryLoop` 9.

### #134 Report server refuses another host name

- Code scanning alert 2 (`sim/serve-helpers.ts`) is still open on `main`, although the fix is merged there.

Good to know:

- `[::1]` and `localhost.` with a dot are refused too. The case of the name does not matter.
- Node answers a missing `Host` with 400 by itself; that is switched off so that it gets 403.
- CRAP: none above 6.

### #139 Operating procedure on the board

- Read the five chapters as an operator: the rod rules (+40 pcm, again below +30, trim at +10 and −10), the feed pump at 2 %, the advice under Watch.
- The panel on your laptop, above all the page "Reactor" at 1280 px: the core display wraps.
- Follow a chapter by hand. The test looks once a plant second, which a person matches only at 1× to 10×.

Good to know:

- The decisions are in [ADR 0019](adr/0019-operating-procedure-on-the-board.md). The card "Heat-up" is gone, so Q121.1 on its eight steps was removed.
- Not every figure is read from the text by a test: end-state ones (490 kg/s, bypass opening 65 %, room 15 %, the times) are asserted as numbers in the golden test, so a change of the text alone would not fail.
- Heat-up takes about 15 hours of plant time from RHR off.
- The chapters pick the shutdown banks by group, as the board does.
- A tick box in focus no longer swallows the page keys.
- CRAP above 6: `Board` 11, `onKey` 7.

### #58 1/M plot

- The look of the plot view on the page "Reactor", and the button "Show plot" / "Show core" in the top left corner of the plate.
- "New plot" shows two buttons, "Against rod steps" and "Against boron". The old points go only when one is pressed.

Good to know:

- The prediction shows a dash when 1/M does not fall towards more rod steps or less boron, or when the last two points are at one position.
- The rod axis is fixed at 0 to 912 steps. The boron axis follows the points, and a prediction within 200 ppm of them.
- The test waits 10 minutes per point and gets 499.2 predicted for critical at 499.4 steps. Points taken quickly predict later than the real position.
- CRAP above 6: `Board` 11, `ReactorPanel` 9.

### #143 Iodine and xenon in the core

- The graph "Iodine and xenon" in a scenario report, for example `pnpm sim raise-power`.

Good to know:

- Engine against published: steady at 10 / 30 / 50 / 100 % 950 / 1878 / 2332 / 2850 pcm against 940 / 1900 / 2400 / 2850; peaks after a trip from 100 / 80 / 50 % 5148 / 4348 / 3095 pcm against 5030 / 4250 / 3040.
- The peak from 50 % comes after 6.4 h. The source gives 8 to 9 h without saying from which power.
- The power presets start with less boron: 10 ppm at 1 %, 80 ppm at 10 %, 250 ppm at 100 %. That 100 % holds steady is not tested, as it is parked until epic 3.
- Recorded anew with the approval of the owner: `feed-hand-over`, `feed-pump-lost`, `raise-on-level-control`, `raise-power`, `scram-restart`, `start-up` and `steam-by-hand`.
- Test expectations changed with the approval of the owner: before the scram in `scram-restart` the decay heat is above 1.6 % (was 1.65) and the core heat at least 98 % (was 99) of that at 30 % power, as xenon pulls the power down in the hold; in `bypass-limit` the first warning comes at 36.7 % power (was 36).
- The unit test on a lower bypass setpoint starts with the xenon of the power it settles at, and with 199.24 kg/s of feedwater instead of 188. Its limits are the same.
- With the feedwater valve in manual at power, burning xenon slowly raises the power and can drain the steam generators to the low level scram, seen about 50 minutes after lowering the bypass setpoint.
- CRAP above 6: `feedCommand` 12, from before this ticket.

### #144 Random power history

- The plate "Power history" on the page "Reactor": beside the boron at 1920 px, under the core display at 1280 px. At 1280 × 720 that page already scrolled, and is now slightly longer.
- The line in the event log: "Power history: 80 % power, scram 6 h ago".

Good to know:

- The event log now starts with "Loaded preset: Cold shutdown" and its history when the page opens. It was empty before.
- With a history the plant starts with its decay heat: the fuel is a little warmer, and the coolant of hot standby and critical up to about 0.3 K.
- Two hours after a scram from 100 % the xenon still rises fast: a critical core then loses about 12 pcm a minute.
- Power presets ignore a history. `?xenon=off` does work on them.
- No recorded run and no test limit changed.
- CRAP above 6: `ReactorPanel` 12, `feedCommand` 12, `createPrimaryLoop` 10, `fixedHistory` 8, `protectFeedwater` 7 and `step` 7.

### #145 Warning "Cold shutdown margin low"

- The tile "Shutdown margin low" in the reactor row of the annunciator; hover shows the full name.

Good to know:

- It comes on at 682 ppm and clears at 689 ppm. It looks at the boron only, and takes the cold core at 50 °C.
- With the approval of the owner the criterion "no preset raises it" excepts two starts: 100 % power (574 ppm), and Critical after about 35 % of the possible histories.
- Diluting with all rods in, it comes at 681.8 ppm, 36 minutes before "Neutron level rising while shut down" at 647.7 ppm. The edge scenario `dilution-rods-in` expects it, with the approval of the owner.
- `README.md` lists no warnings, so it did not change. No recorded run changed.
- CRAP above 6: `feedCommand` 12, from before this ticket.

### #146 Procedure with xenon

- Read chapter 2 "Approach to critical" as an operator, above all step 3: the dilution stops at the figure for the hours as they are by then, not those at the start. Stopping at the figure of the start (395 ppm) ended with the rods fully in and a scram on low steam generator level after 15 hours.
- The new lines under Watch in the chapters 3 to 5.
- The card "Xenon after a scram", opened by the "?" of the plate "Power history", over the core display.

Good to know:

- Followed as written from hot standby with 100 %, 8 hours, chapter 2 reaches critical at about 450 ppm, with bank B about 80 % and bank C about 24 % out. Only "Cold shutdown margin low" comes on, as the text says. The dilution takes about 7 hours of plant time.
- The chapter and the card read the same table from `docs/plant/procedure.md`. A test compares every figure with the engine.
- Decided by the owner: the end of chapter 3 keeps its steam flow of about 17 kg/s. A line under Watch gives the 25 kg/s of a start eight hours after 100 %.
- The example of 240 ppm (825 to 585) is that of the ticket. The table has 250 ppm for 100 % at 0 hours.
- While the xenon still rises, for example 2 hours after a scram, step 2 of chapter 3 needs OUT to +40 pcm again. The text says so, but no kept test follows chapter 3 with a history.
- CRAP above 6: `ReactorPanel` 12.

### #148 Xenon end cases

- The report of the new scenario, `pnpm sim:view xenon-peak`: nobody has looked at it yet.
- The bands in `sim/edge/xenon-peak.test.ts`: critical at 450 ± 15 ppm after 6.5 to 9 hours, power 30 ± 1.5 %, bank C 34 ± 10 %, the xenon down by more than 1400 pcm, and a margin above 1000 pcm at the end.

Good to know:

- No xenon was covered already, by the golden scenario of the start-up and by the chapters 2 to 5 of the procedure.
- Against the most xenon (100 %, 8 hours) the reactor is critical after 7.4 hours at 453 ppm, and at 30 % power an hour later.
- Power then holds for 6 hours while the xenon falls from 3898 to 2401 pcm, with boric acid 300 L at a time (452 to 584 ppm) and bank C at 31 to 37 %. No scram.
- Shut down after 15 hours at 584 ppm, the core would be critical cold (456 pcm above) once the xenon is gone. The warning is on from 682 ppm in the dilution, long before that. Borating clears it at 689 ppm and ends at 825 ppm, with a margin of about 3120 pcm.
- The shutdown is at 15 hours on purpose: some hours later the boron is above 615 ppm again, and the trap is gone.
- This operator dilutes until the reactor is just above critical and does not use the table of the procedure. It ends at about the same boron.
- No recorded run and no test limit changed. CRAP above 6 (`runScenario` 10, `play` 9, `check` 9) is in `sim/scenario.ts`.

### #70 Rod drive: split driveLever

- On the page "Reactor", pick the rod sequence, a bank and a rod group, and tap, hold and latch the lever. All of it should work as before.

Good to know:

- `driveLever` went from a CRAP score of 10 to 6; what is split off scores 4 and 2.
- A wrong name for a selection, such as "B3" or "SC1", is now a type error, and still refused at run time.
- SC, SD and SE are listed by hand in `src/engine/rods/banks.ts` as the banks with a single group. A change of `CLUSTERS` has to follow there.
- In the tests only types changed. No recorded run changed.

### #137 CRAP scores of 6 or less

- The page "Reactor" at 1920 and 1280 px: change the width past the switch between the two layouts, and show and hide the 1/M plot. The layout tests pass, but nobody looked at it.

Good to know:

- All 17 methods, and what is split off from them, score 6 or less. No method in `src/` scores above 6 now, and none is N/A.
- Behaviour is the same: no existing test and no recorded run changed. The scenario `heat-up` takes as long as before, about 7.6 s.
- New is a test for the branch of the bypass controller that had none.
- The CRAP tool gives N/A for a short arrow function whose expression is on its own line. A `{ return … }` body solves that.

### #113 Warning "RHR on, no heat-up"

- On the board: start the four coolant pumps from cold shutdown with RHR on, and the warning comes on with the fourth. In a cooldown, take RHR into service with the four pumps running: no warning, and the playback speed stays as it is.

Good to know:

- The two accepted edge cases are in ADR 0007, each with a test.
- The order of the two actions counts also while paused.
- `cool-down` and `relief-cool-down` no longer expect the warning. No recorded run changed.

### #147 Reference cards too tall at 1280 × 720

- At 1280 × 720: the card "Bypass limit" has its lines closer together and is 12 px wider. Does it still read well?
- At 1280 × 720: the card "Boron dosing" is 44 px higher than the lower edge of its plate. Does it sit well?

Good to know:

- Both cards are whole in the window with 9 to 12 px left below them, also "Bypass limit" with the relief valve in manual. No text was cut and no font made smaller.
- The new rules count for every window up to 800 px high, also a wide one. At 1920 × 1080 nothing changed.

### #157 Intermediate range in amps

- The card "Scram and block limits" and the chapters 2 to 5 of the procedure: do the texts in amps read well?

Good to know:

- 100 % power is 1e-3 A (A). Only the board converts; the engine, the scenarios and their reports stay in %.
- In amps: the readout, the procedure where it reads the intermediate range, and on the cards the scram setpoint (2.5e-4 A) and the source range block point (1.0e-9 A), both with the % beside them.
- Still in %: reactor power, the blocks above 10 % power and the scrams of the power range.
- Below 1e-10 A it reads 0 A, a decade below the source range block point.

### #149 Landing page

- The look of the landing page, at 1920 and 1280 px.
- "Choose" opens at 100 % and 24 hours, picked by the worker. Good defaults?
- During a session: "Back to main" in the header, then "Back". The event log, the procedure and the 1/M plot are as you left them.

Good to know:

- Under the landing page the board does nothing: no keys and no horn. A rod lever that was latched stops, as when you leave the reactor page.
- "Start" gives a fresh board: the event log is closed, and the ticks of the procedure and the points of the 1/M plot are gone.
- The power presets still follow `?xenon=off`, as before.

### #150 Exercises on the landing page

- The texts of the four exercises (`src/exercises.ts`): do they read well, and do they give away too little or too much?
- Play the exercises on the board: nobody has done that yet.

Good to know:

- "Critical at the peak" can be done. In the edge scenario `critical-at-peak` an operator holds 0.96 to 1.05 % power from half an hour to nine hours after the start, without a scram. It takes 2100 L of boric acid (395 to 461 ppm), while about 1000 pcm of xenon goes away.
- That run does not cover the shutdown at the end of the exercise. The other three exercises have no run of their own.
- The warning "Cold shutdown margin low" is on from the start of "Critical at the peak", as its boron is low.
- An exercise is marked as chosen whenever the fields match it, also when they were set by hand.

### #151 Plant guide in the app

- How the guide looks and reads, at 1920 and 1280 px.
- The place of the button "Plant guide", to the left of "Start".

Good to know:

- A test compares the figures of the text with the engine. It does not cover the four steam generators, which the engine has as one, or what the text says without a figure, such as "climbs slowly" and "a few percent" of decay heat.
- The test on "about an hour" for the vacuum is loose: it accepts half an hour to an hour and a half.
- The app shows headings, paragraphs and bold text. A list, table or link in `docs/plant/guide.md` makes a test fail, until the app can show it.

### #167 "Back to main" and the welcome text

- The welcome text, and the place of "Back to main" in the header.

Good to know:

- The header no longer names the loaded preset. The event log has it.

### #123 Plant diagram

- The diagram on the landing page and at the top of chapter 3 of the guide, at 1920 and 1280 px.
- At 1280 × 720 with "Choose" open the diagram shrinks, to keep "Start" in view. Its names are then about 11 px high: still easy to read?
- Click a component on the landing page, then "Back"; and in the guide "Back to the diagram" under a component text.

Good to know:

- The exercises are below the diagram and the choices, so they need scrolling, at 1920 × 1080 too. The layout tests of #150 and #167 were changed for that.
- The deaerator valve, makeup and reject cannot be clicked, as the guide has no heading for them.
- A fault of #151 is corrected with it: opened from a session on an overview, the guide had its columns wrong.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30. The layout of the reactor panel is done: the owner finished it on 25 December 2026, for 1920px and 1280px wide.

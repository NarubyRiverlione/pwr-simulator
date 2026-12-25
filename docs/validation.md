# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35). New ones are listed here.

- **Q75.1** The new page is titled "Steam". "Secondary loop" pushed SCRAM to the second row of the header at 1280 px in the headless browser of the worker. Keep "Steam"?

## To check per ticket

### #71 Code review defects

- Pause with all rods in, Latch on, SA, press Out, SCRAM, hold reset, resume: the rods stay in and the lever is released.
- On the reactor or primary loop page, open the preset menu and press Esc: the menu closes and the page stays. A second Esc goes to the overview.
- Start `pnpm sim:serve` twice: the second prints one line that names the port and `PORT`.

Good to know:

- A refusal still stays in the status as before; only the comment in the engine changed.
- No golden or edge run changed.
- CRAP above 6: `driveLever` 10; `driveGroup`, `advance`, `move` and `perform` 7. `speedOf` got no score, as the tool could not match its coverage.

### #69 Command groups in a list

- Nothing to see in the app: the behaviour is unchanged.

Good to know:

- `perform` went from CRAP 7 to 3; no method in `src/engine/engine.ts` is above 6 any more.
- An unknown command had no test; it has one now.
- No golden or edge run changed.

### #73 Latched lever let go before a scram

- Hot standby, Latch on, SC, press Out and let go, SCRAM, hold reset: the lever is released, and a new press moves the rods as usual.

Good to know:

- The two effects named in the ticket, a coolant cold alarm with nobody on the lever and a period short block that stays, could not be reproduced through the engine before the fix: the coolant settles at about 292 °C after a scram, and a dilution scrams on source range high first. The tests are therefore on the rod drive.
- No golden or edge run changed.
- CRAP above 6: `driveLever` 10; `driveGroup`, `advance`, `hold` and `move` 7. `hold` is new in this list, for the one branch the fix added. `speedOf` got no score, as the tool could not match its coverage.

### #74 No full power until the turbine

- The preset menu, and "Choose another" at the end of a session, do not offer 100 % power.
- The overview shows no electrical output, and nothing looks missing where it was.
- Raise power from the critical preset to about 30 %: the coolant average settles at about 297 °C and the steam pressure at about 74 bar.

Good to know:

- `pump-lost` was not named in the ticket, but uses the same operator: it now loses the pump at about 30 % instead of full power. Its other checks are unchanged.
- The checks at 30 % follow from the model, with the width of the full power bands; the derivation is in `sim/golden/bands.ts` and the closing comment. #75 worked them out anew for its steam pressure, so the values above are now about 298.5 °C and 76.3 bar.
- A scram from 30 % still gives the alarm "Pressurizer pressure low".
- Only `raise-power`, `scram-restart` and `start-up` were recorded anew.
- Seen, not changed: "Out of service" at the residual heat removal on the overview is slightly wider than its LCD.
- CRAP above 6: `approachByDilution` 10, not changed by this ticket. The methods of `Overview` got no score.

### #75 Free steam pressure, held by the bypass valve

- The new page "Steam" at 1920 and 1280 px: the room on the bypass first, with red on the heat scale from the bypass limit; then steam pressure and bypass opening. The desk shows the state only, as there is nothing to operate until #76.
- The overview: steam pressure and steam flow above the steam generator, and the bypass valve with its opening. The steam generator and the valve open the new page.
- 10 % power: 76.3 bar, steam flow about 199 kg/s and the bypass 26 % open, all steady.
- Raise power from critical to about 30 %: the pressure rises to about 77.8 bar on the way, then returns to 76.3 bar, with the coolant average at about 298.5 °C.

Good to know:

- After a scram from 30 % the bypass closes with a lag. The coolant dips to about 289.0 °C and the primary pressure to 139 bar (147 bar before). The low temperature shut-off of #77 acts below 289.4 °C, so it will act there; ADR 0013 asks for that.
- Hot standby comes about half an hour later in a heat-up, after about 14.25 hours: filling the steam space evaporates about 16 t of water. The heat-up scenario runs 15 hours instead of 14.5; its checks are unchanged.
- The hidden 100 % preset no longer holds steady, as the bypass takes 40 %. That check is parked until epic 3. The test of the scram at 109 % now starts from this preset.
- Until #78 nothing limits the steam pressure once the bypass is fully open.
- Recorded anew: `hold-presets`, `approach-to-critical`, `dilute-to-critical`, `raise-power`, `scram-restart`, `heat-up` and `start-up`. The closing comment gives the reason for each; no tolerance changed.
- `raise-power` got a time limit of 120 s, as its scripted operator moves the rods more often and the run takes longer.
- CRAP above 6: `runScenario` 10, `check` 9, `play` 7, `Board` 7 and `Scale` 7. The methods of `Overview` got no score.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30. The layout of the reactor panel is done: the owner finished it on 25 December 2026, for 1920px and 1280px wide.
